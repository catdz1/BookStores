import { randomInt } from 'node:crypto'
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma } from '../../generated/prisma/client.js'
import { env, hasPayosConfig } from '../../config/env.js'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { sendOrderEmail } from '../../services/resend.service.js'
import { calculateDiscount } from '../promotions/promotions.service.js'
import { effectiveBookPrice } from '../../lib/book-pricing.js'
import { createPayosLink, getPayosClient } from '../../services/payos.service.js'
import { reserveOrderInventory, restoreOrderInventory } from './order-inventory.js'
import type { checkoutSchema } from './orders.schemas.js'
import type { z } from 'zod'

type CheckoutInput = z.infer<typeof checkoutSchema>

function orderNumber() {
  return `BS-${Date.now().toString().slice(-8)}-${randomInt(100, 999)}`
}

function paymentOrderCode() {
  return randomInt(1_000_000_000, 9_999_999_999)
}

async function releasePromotionUsage(tx: Prisma.TransactionClient, promotionId: string | null) {
  if (!promotionId) return
  await tx.promotion.updateMany({ where: { id: promotionId, usageCount: { gt: 0 } }, data: { usageCount: { decrement: 1 } } })
}

export async function createOrder(userId: string, input: CheckoutInput) {
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  if (input.paymentMethod === PaymentMethod.COD && paymentOptions.codEnabled === false) throw new HttpError(409, 'Phương thức COD đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  const payosEnabled = typeof paymentOptions.payosEnabled === 'boolean' ? paymentOptions.payosEnabled : typeof paymentOptions.vietQrEnabled === 'boolean' ? paymentOptions.vietQrEnabled : hasPayosConfig()
  if (input.paymentMethod === PaymentMethod.PAYOS && !payosEnabled) throw new HttpError(409, 'Phương thức PayOS / VietQR đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  if (input.paymentMethod === PaymentMethod.PAYOS && !hasPayosConfig()) throw new HttpError(503, 'Thanh toán PayOS chưa được cấu hình. Hãy chọn COD hoặc cấu hình PayOS.', 'PAYOS_NOT_CONFIGURED')
  const expiresAt = new Date(Date.now() + 15 * 60_000)
  let order: Prisma.OrderGetPayload<{ include: { items: true; payment: true; user: { select: { id: true; email: true; fullName: true } } } }>

  try {
    order = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true } })
      const cart = await tx.cart.findUnique({ where: { userId }, include: { items: { include: { book: true } } } })
      if (!user || !cart || cart.items.length === 0) throw new HttpError(400, 'Giỏ hàng đang trống.', 'CART_EMPTY')
      const activeItems = cart.items.filter((item) => item.book.active && item.book.status === 'ACTIVE')
      if (activeItems.length !== cart.items.length) throw new HttpError(409, 'Một số sách trong giỏ không còn được bán.', 'CART_BOOK_UNAVAILABLE')
      for (const item of activeItems) {
        if (item.book.stock < item.quantity) throw new HttpError(409, `Chỉ còn ${item.book.stock} cuốn “${item.book.title}” trong kho.`, 'INSUFFICIENT_STOCK')
      }
      await reserveOrderInventory(tx, activeItems.map(({ book, quantity }) => ({ bookId: book.id, titleSnapshot: book.title, quantity })))
      const subtotalVnd = activeItems.reduce((sum, item) => sum + item.quantity * effectiveBookPrice(item.book), 0)
      if (subtotalVnd <= 0 || !Number.isSafeInteger(subtotalVnd) || subtotalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng vượt giới hạn lưu trữ hợp lệ.', 'INVALID_ORDER_TOTAL')

      let promotionId: string | undefined
      let discountVnd = 0
      if (input.promotionCode) {
        const promotion = await tx.promotion.findUnique({ where: { code: input.promotionCode.toUpperCase().replace(/\s+/g, '') } })
        if (!promotion) throw new HttpError(400, 'Mã ưu đãi không hợp lệ.', 'PROMOTION_NOT_FOUND')
        discountVnd = calculateDiscount(promotion, subtotalVnd)
        promotionId = promotion.id
        if (promotion.usageLimit !== null) {
          const claimed = await tx.promotion.updateMany({ where: { id: promotion.id, active: true, usageCount: { lt: promotion.usageLimit }, endsAt: { gt: new Date() } }, data: { usageCount: { increment: 1 } } })
          if (claimed.count !== 1) throw new HttpError(409, 'Mã ưu đãi vừa hết lượt sử dụng.', 'PROMOTION_EXHAUSTED')
        } else {
          await tx.promotion.update({ where: { id: promotion.id }, data: { usageCount: { increment: 1 } } })
        }
      }

      const shippingVnd = subtotalVnd >= (Number.isSafeInteger(paymentOptions.freeShippingThresholdVnd) ? Number(paymentOptions.freeShippingThresholdVnd) : env.FREE_SHIPPING_THRESHOLD_VND) ? 0 : Number.isSafeInteger(paymentOptions.shippingFeeVnd) ? Number(paymentOptions.shippingFeeVnd) : env.SHIPPING_FEE_VND
      const totalVnd = subtotalVnd - discountVnd + shippingVnd
      if (totalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng vượt giới hạn lưu trữ hợp lệ.', 'INVALID_ORDER_TOTAL')
      if (!Number.isSafeInteger(totalVnd) || totalVnd <= 0) throw new HttpError(400, 'Tổng thanh toán không hợp lệ.', 'INVALID_ORDER_TOTAL')
      const paymentMethod = input.paymentMethod
      const created = await tx.order.create({
        data: {
          orderNumber: orderNumber(), userId, promotionId, status: paymentMethod === PaymentMethod.PAYOS ? OrderStatus.PENDING_PAYMENT : OrderStatus.PLACED,
          paymentMethod, subtotalVnd, discountVnd, shippingVnd, totalVnd,
          inventoryReservedAt: new Date(),
          recipient: input.recipient, phone: input.phone, province: input.province, district: input.district, ward: input.ward, street: input.street,
          customerNote: input.customerNote || null,
          items: { create: activeItems.map(({ book, quantity }) => ({ bookId: book.id, titleSnapshot: book.title, authorSnapshot: book.author, coverSnapshot: book.coverUrl, priceVnd: effectiveBookPrice(book), quantity })) },
          payment: { create: { method: paymentMethod, status: PaymentStatus.UNPAID, providerOrderCode: paymentMethod === PaymentMethod.PAYOS ? String(paymentOrderCode()) : null, expiresAt: paymentMethod === PaymentMethod.PAYOS ? expiresAt : null } },
        },
        include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } },
      })
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } })
      return created
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  } catch (error) {
    if (error instanceof HttpError) throw error
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new HttpError(409, 'Đơn hàng đang được xử lý đồng thời. Vui lòng kiểm tra giỏ hàng và thử lại.', 'CHECKOUT_CONFLICT')
    throw error
  }

  if (order.paymentMethod === PaymentMethod.PAYOS) {
    try {
      const payosOrderCode = Number(order.payment?.providerOrderCode)
      const link = await createPayosLink({
        orderCode: payosOrderCode,
        amount: order.totalVnd,
        orderNumber: order.orderNumber,
        items: order.items.map((item) => ({ name: item.titleSnapshot, quantity: item.quantity, price: item.priceVnd })),
        recipient: order.recipient,
        phone: order.phone,
        address: `${order.street}, ${order.ward}, ${order.district}, ${order.province}`,
        email: order.user.email,
        expiresAt: Math.floor(expiresAt.getTime() / 1000),
      })
      await prisma.payment.update({ where: { orderId: order.id }, data: { providerRef: link.paymentLinkId, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode, expiresAt: link.expiredAt ? new Date(link.expiredAt * 1000) : expiresAt } })
      order = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    } catch (error) {
      await releaseOrderInventory(order.id, PaymentStatus.FAILED)
      console.error('PayOS checkout link creation failed', error)
      if (error instanceof HttpError) throw error
      throw new HttpError(502, 'Không thể tạo liên kết thanh toán. Vui lòng thử lại hoặc chọn COD.', 'PAYOS_CREATE_FAILED')
    }
  }

  const emailSettings = await prisma.systemSetting.findUnique({ where: { key: 'notifications' }, select: { value: true } })
  const emailOptions = emailSettings?.value && typeof emailSettings.value === 'object' && !Array.isArray(emailSettings.value) ? emailSettings.value as Record<string, unknown> : {}
  if (emailOptions.autoOrderEmail !== false) try { await sendOrderEmail(order.user.email, order.orderNumber, order.totalVnd) } catch (error) { console.error('Order confirmation email failed', error) }
  return order
}

export async function getCheckoutQuote(userId: string, promotionCode?: string | null) {
  const cart = await prisma.cart.findUnique({ where: { userId }, include: { items: { include: { book: true } } } })
  if (!cart || cart.items.length === 0) throw new HttpError(400, 'Giỏ hàng đang trống.', 'CART_EMPTY')
  for (const item of cart.items) {
    if (!item.book.active) throw new HttpError(409, `Sách “${item.book.title}” không còn được bán.`, 'BOOK_UNAVAILABLE')
    if (item.quantity > item.book.stock) throw new HttpError(409, `Chỉ còn ${item.book.stock} cuốn “${item.book.title}” trong kho.`, 'INSUFFICIENT_STOCK')
  }
  const subtotalVnd = cart.items.reduce((sum, item) => sum + item.quantity * effectiveBookPrice(item.book), 0)
  if (!Number.isSafeInteger(subtotalVnd) || subtotalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng vượt giới hạn lưu trữ hợp lệ.', 'INVALID_ORDER_TOTAL')
  let promotion: { id: string; code: string } | null = null
  let discountVnd = 0
  if (promotionCode?.trim()) {
    const found = await prisma.promotion.findUnique({ where: { code: promotionCode.toUpperCase().replace(/\s+/g, '') } })
    if (!found) throw new HttpError(404, 'Mã ưu đãi không hợp lệ.', 'PROMOTION_NOT_FOUND')
    discountVnd = calculateDiscount(found, subtotalVnd)
    promotion = { id: found.id, code: found.code }
  }
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  const shippingVnd = subtotalVnd >= (Number.isSafeInteger(paymentOptions.freeShippingThresholdVnd) ? Number(paymentOptions.freeShippingThresholdVnd) : env.FREE_SHIPPING_THRESHOLD_VND) ? 0 : Number.isSafeInteger(paymentOptions.shippingFeeVnd) ? Number(paymentOptions.shippingFeeVnd) : env.SHIPPING_FEE_VND
  const totalVnd = subtotalVnd - discountVnd + shippingVnd
  if (totalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng vượt giới hạn lưu trữ hợp lệ.', 'INVALID_ORDER_TOTAL')
  return { subtotalVnd, discountVnd, shippingVnd, totalVnd, promotion }
}

async function releaseOrderInventory(orderId: string, paymentStatus = PaymentStatus.FAILED) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true } })
    if (!order || order.status !== OrderStatus.PENDING_PAYMENT) return
    const cancelled = await tx.order.updateMany({ where: { id: order.id, status: OrderStatus.PENDING_PAYMENT }, data: { status: OrderStatus.CANCELLED, cancelledAt: new Date(), paymentStatus } })
    if (cancelled.count !== 1) return
    if (order.inventoryReservedAt) await restoreOrderInventory(tx, order.items)
    await releasePromotionUsage(tx, order.promotionId)
    if (order.payment) await tx.payment.update({ where: { id: order.payment.id }, data: { status: paymentStatus } })
  })
}

export async function cancelOrder(userId: string, orderId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId, userId }, include: { items: true, payment: true } })
    if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
    if (!(new Set<OrderStatus>([OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT])).has(order.status) || order.paymentStatus === PaymentStatus.PAID) throw new HttpError(409, 'Đơn hàng đã được xử lý và không thể hủy trực tuyến.', 'ORDER_NOT_CANCELLABLE')
    const cancelled = await tx.order.updateMany({ where: { id: order.id, status: order.status, paymentStatus: { not: PaymentStatus.PAID } }, data: { status: OrderStatus.CANCELLED, cancelledAt: new Date(), paymentStatus: order.paymentMethod === PaymentMethod.PAYOS ? PaymentStatus.FAILED : order.paymentStatus } })
    if (cancelled.count !== 1) throw new HttpError(409, 'Đơn hàng vừa được cập nhật và không thể hủy trực tuyến.', 'ORDER_NOT_CANCELLABLE')
    if (order.inventoryReservedAt) await restoreOrderInventory(tx, order.items)
    await releasePromotionUsage(tx, order.promotionId)
    if (order.payment) await tx.payment.update({ where: { id: order.payment.id }, data: { status: order.paymentMethod === PaymentMethod.PAYOS ? PaymentStatus.FAILED : order.paymentStatus } })
    return order
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  if (result.paymentMethod === PaymentMethod.PAYOS && result.payment?.providerOrderCode) {
    try { await getPayosClient().paymentRequests.cancel(Number(result.payment.providerOrderCode), 'Customer cancelled order') }
    catch (error) { console.warn('Could not cancel provider payment link after local cancellation', error) }
  }
  return { cancelled: true }
}

export async function listCustomerOrders(userId: string) {
  return prisma.order.findMany({ where: { userId }, include: { items: true, payment: true }, orderBy: { createdAt: 'desc' }, take: 100 })
}

export async function getCustomerOrder(userId: string, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, userId }, include: { items: true, payment: true } })
  if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
  return order
}

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: [OrderStatus.CANCELLED],
  PLACED: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.DELIVERED],
  DELIVERED: [],
  CANCELLED: [],
}

export async function listAdminOrders(status?: OrderStatus, search?: string) {
  return prisma.order.findMany({ where: { ...(status ? { status } : {}), ...(search ? { OR: [{ orderNumber: { contains: search, mode: 'insensitive' } }, { recipient: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }] } : {}) }, include: { items: true, payment: true, user: { select: { email: true, fullName: true } } }, orderBy: { createdAt: 'desc' }, take: 200 })
}

export async function updateAdminOrder(orderId: string, nextStatus: OrderStatus, actorName?: string, reason?: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true } })
    if (!existing) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
    if (!allowedTransitions[existing.status].includes(nextStatus)) throw new HttpError(409, 'Trạng thái đơn hàng không thể chuyển theo bước này.', 'INVALID_ORDER_TRANSITION')
    if (nextStatus === OrderStatus.CANCELLED && existing.paymentStatus === PaymentStatus.PAID) throw new HttpError(409, 'Đơn đã thanh toán cần xử lý hoàn tiền trước khi hủy.', 'REFUND_REQUIRED')

    const deliveredAt = existing.paidAt ?? new Date()
    const cancellationPaymentStatus = existing.paymentMethod === PaymentMethod.PAYOS && existing.paymentStatus !== PaymentStatus.PAID ? PaymentStatus.FAILED : existing.paymentStatus
    const changed = await tx.order.updateMany({ where: { id: orderId, status: existing.status }, data: { status: nextStatus, ...(nextStatus === OrderStatus.CANCELLED ? { cancelledAt: new Date(), paymentStatus: cancellationPaymentStatus } : {}), ...(nextStatus === OrderStatus.DELIVERED && existing.paymentMethod === PaymentMethod.COD ? { paymentStatus: PaymentStatus.PAID, paidAt: deliveredAt } : {}) } })
    if (changed.count !== 1) throw new HttpError(409, 'Đơn hàng vừa được cập nhật. Vui lòng tải lại trước khi tiếp tục.', 'ORDER_STATUS_CONFLICT')
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, payment: true } })
    if (nextStatus === OrderStatus.CANCELLED) {
      if (existing.inventoryReservedAt) await restoreOrderInventory(tx, existing.items)
      await releasePromotionUsage(tx, existing.promotionId)
      if (order.payment) await tx.payment.update({ where: { id: order.payment.id }, data: { status: cancellationPaymentStatus } })
      if (reason?.trim() && actorName) await tx.orderNote.create({ data: { orderId, authorName: actorName, content: `Lý do hủy đơn: ${reason.trim()}` } })
    }
    if (nextStatus === OrderStatus.DELIVERED && existing.paymentMethod === PaymentMethod.COD && order.payment) await tx.payment.update({ where: { id: order.payment.id }, data: { status: PaymentStatus.PAID, paidAt: order.payment.paidAt ?? deliveredAt } })
    return order
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new HttpError(409, 'Tồn kho vừa thay đổi trong một giao dịch khác. Hãy tải lại đơn hàng trước khi xác nhận đã giao.', 'ORDER_INVENTORY_CONFLICT')
    }
    throw error
  })
  if (nextStatus === OrderStatus.CANCELLED && updated.paymentMethod === PaymentMethod.PAYOS && updated.payment?.providerOrderCode) {
    try { await getPayosClient().paymentRequests.cancel(Number(updated.payment.providerOrderCode), 'Admin cancelled order') }
    catch (error) { console.warn('Could not cancel PayOS link after admin cancellation', error) }
  }
  return updated
}

export async function recordCodCollection(orderId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
    if (order.paymentStatus === PaymentStatus.PAID) return order
    if (order.paymentMethod !== PaymentMethod.COD || order.status !== OrderStatus.DELIVERED) throw new HttpError(409, 'Chỉ ghi nhận COD sau khi đơn đã giao thành công.', 'COD_NOT_COLLECTABLE')

    const paidAt = order.paidAt ?? new Date()
    const marked = await tx.order.updateMany({ where: { id: order.id, paymentStatus: { not: PaymentStatus.PAID } }, data: { paymentStatus: PaymentStatus.PAID, paidAt } })
    if (marked.count !== 1) return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })

    await tx.payment.updateMany({ where: { orderId: order.id }, data: { status: PaymentStatus.PAID, paidAt: order.payment?.paidAt ?? paidAt } })
    return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
  })
}

export async function expirePendingPayments() {
  const candidates = await prisma.order.findMany({ where: { status: OrderStatus.PENDING_PAYMENT, paymentStatus: PaymentStatus.UNPAID, payment: { is: { expiresAt: { lte: new Date() }, providerOrderCode: { not: null } } } }, include: { items: true, payment: true }, take: 100 })
  for (const order of candidates) {
    const code = Number(order.payment?.providerOrderCode)
    if (!Number.isSafeInteger(code)) continue
    try {
      const payos = getPayosClient()
      const providerLink = await payos.paymentRequests.get(code)
      if (providerLink.status === 'PAID') {
        const reference = providerLink.transactions.at(-1)?.reference
        await markOrderPaid(order.id, reference ?? `reconcile-${code}`, `reconcile-${code}-${providerLink.amountPaid}`)
        continue
      }
      if (providerLink.status === 'PENDING') await payos.paymentRequests.cancel(code, 'Payment window expired')
    } catch (error) { console.warn('PayOS expiry check failed; keeping stock reserved for next retry', error); continue }
    await releaseOrderInventory(order.id)
  }
}

export async function markOrderPaid(orderId: string, reference: string, eventId: string, payload?: Prisma.InputJsonValue) {
  await prisma.$transaction(async (tx) => {
    const existingEvent = await tx.paymentEvent.findUnique({ where: { providerEventId: eventId }, select: { id: true } })
    if (existingEvent) return
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { payment: true } })
    if (!order?.payment) throw new HttpError(404, 'Không tìm thấy giao dịch.', 'PAYMENT_NOT_FOUND')
    const now = new Date()
    await tx.paymentEvent.create({ data: { paymentId: order.payment.id, providerEventId: eventId, payload: payload ?? { reference } } })
    if (order.paymentStatus !== PaymentStatus.PAID) {
      await tx.payment.update({ where: { id: order.payment.id }, data: { status: PaymentStatus.PAID, providerRef: reference, paidAt: now, lastWebhookAt: now } })
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: PaymentStatus.PAID, paidAt: now, ...(order.status === OrderStatus.PENDING_PAYMENT ? { status: OrderStatus.PLACED } : {}) } })
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}

export async function markOrderPaymentFailed(orderId: string, reference: string, eventId: string, payload: Prisma.InputJsonValue) {
  await prisma.$transaction(async (tx) => {
    if (await tx.paymentEvent.findUnique({ where: { providerEventId: eventId }, select: { id: true } })) return
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true } })
    if (!order?.payment) throw new HttpError(404, 'Không tìm thấy giao dịch.', 'PAYMENT_NOT_FOUND')
    await tx.paymentEvent.create({ data: { paymentId: order.payment.id, providerEventId: eventId, payload } })
    if (order.status === OrderStatus.PENDING_PAYMENT && order.paymentStatus !== PaymentStatus.PAID) {
      const cancelled = await tx.order.updateMany({ where: { id: order.id, status: OrderStatus.PENDING_PAYMENT }, data: { status: OrderStatus.CANCELLED, cancelledAt: new Date(), paymentStatus: PaymentStatus.FAILED } })
      if (cancelled.count !== 1) return
      if (order.inventoryReservedAt) await restoreOrderInventory(tx, order.items)
      await releasePromotionUsage(tx, order.promotionId)
      await tx.payment.update({ where: { id: order.payment.id }, data: { status: PaymentStatus.FAILED, providerRef: reference, lastWebhookAt: new Date() } })
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}
