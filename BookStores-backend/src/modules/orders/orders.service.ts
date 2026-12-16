import { randomInt } from 'node:crypto'
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma, ShipmentStatus } from '../../generated/prisma/client.js'
import { env, hasVnpayConfig } from '../../config/env.js'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { sendOrderConfirmationEmail, sendOrderShippingEmail } from '../../services/email.service.js'
import { calculateDiscount } from '../promotions/promotions.service.js'
import { effectiveBookPrice } from '../../lib/book-pricing.js'
import { buildVnpayPaymentUrl } from '../../services/vnpay.service.js'
import { getShippingQuote, getShippingQuotes, type ShippingProvider } from '../../services/shipping.service.js'
import { reserveOrderInventory, restoreOrderInventory } from './order-inventory.js'
import { applyVnpayFailure } from './vnpay-failure.js'
import { expiredVnpayOrdersWhere, sweepExpiredVnpayOrders, VNPAY_PAYMENT_TTL_MS } from './vnpay-expiry.js'
import { createShippingForOrder, cancelShippingForOrder } from './ghn-order.service.js'
import { decideVnpaySettlement } from './vnpay-settlement.js'
import { findIdempotentReplay } from './idempotent-create.js'
import { hashCheckoutPayload } from './idempotency-hash.js'
import { assertShipmentReadyForHandoff } from './shipment-status-policy.js'
import type { checkoutSchema } from './orders.schemas.js'
import type { z } from 'zod'

type CheckoutInput = z.infer<typeof checkoutSchema>

function orderNumber() {
  return `BS-${Date.now().toString().slice(-8)}-${randomInt(100, 999)}`
}

async function releasePromotionUsage(tx: Prisma.TransactionClient, promotionId: string | null) {
  if (!promotionId) return
  await tx.promotion.updateMany({ where: { id: promotionId, usageCount: { gt: 0 } }, data: { usageCount: { decrement: 1 } } })
}

export async function createOrder(userId: string, input: CheckoutInput, ipAddress = '127.0.0.1', idempotencyKey?: string) {
  const quoteCart = await prisma.cart.findUnique({ where: { userId }, include: { items: { include: { book: true } } } })
  const findExisting = () => idempotencyKey ? prisma.order.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } }) : Promise.resolve(null)
  const existing = await findExisting()
  const hashItems = quoteCart?.items.length
    ? quoteCart.items.map((item) => ({ bookId: item.bookId, quantity: item.quantity }))
    : existing?.items.map((item) => ({ bookId: item.bookId ?? '', quantity: item.quantity })) ?? []
  const checkoutPayloadHash = hashCheckoutPayload(input, hashItems)
  const idempotencyHash = idempotencyKey ? checkoutPayloadHash : undefined
  if (existing && idempotencyHash) {
    const replay = await findIdempotentReplay(async () => existing, idempotencyHash)
    return { order: replay!, replayed: true }
  }
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  if (input.paymentMethod === PaymentMethod.COD && paymentOptions.codEnabled === false) throw new HttpError(409, 'Phương thức COD đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  const vnpayEnabled = typeof paymentOptions.vnpayEnabled === 'boolean' ? paymentOptions.vnpayEnabled : hasVnpayConfig()
  if (input.paymentMethod === PaymentMethod.VNPAY && !vnpayEnabled) throw new HttpError(409, 'Phương thức VNPay đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  if (input.paymentMethod === PaymentMethod.VNPAY && !hasVnpayConfig()) throw new HttpError(503, 'Thanh toán VNPay chưa được cấu hình.', 'VNPAY_NOT_CONFIGURED')
  const expiresAt = new Date(Date.now() + 15 * 60_000)
  let order: Prisma.OrderGetPayload<{ include: { items: true; payment: true; user: { select: { id: true; email: true; fullName: true } } } }>

  // Quote carrier fees before entering the serializable transaction. Re-check
  // the cart totals in the transaction to reject a stale quote safely.
  if (!quoteCart || quoteCart.items.length === 0) throw new HttpError(400, 'Giỏ hàng đang trống.', 'CART_EMPTY')
  const quoteItems = quoteCart.items.filter((item) => item.book.active && item.book.status === 'ACTIVE')
  if (quoteItems.length !== quoteCart.items.length) throw new HttpError(409, 'Một số sách trong giỏ không còn được bán.', 'CART_BOOK_UNAVAILABLE')
  const quoteSubtotalVnd = quoteItems.reduce((sum, item) => sum + item.quantity * effectiveBookPrice(item.book), 0)
  let quoteDiscountVnd = 0
  if (input.promotionCode) {
    const promotion = await prisma.promotion.findUnique({ where: { code: input.promotionCode.toUpperCase().replace(/\s+/g, '') } })
    if (!promotion) throw new HttpError(400, 'Mã ưu đãi không hợp lệ.', 'PROMOTION_NOT_FOUND')
    quoteDiscountVnd = calculateDiscount(promotion, quoteSubtotalVnd)
  }
  const quoteQuantity = quoteItems.reduce((total, item) => total + item.quantity, 0)
  const shipping = await getShippingQuote({ provider: input.shippingProvider, recipient: input.recipient, phone: input.phone, province: input.province, provinceId: input.provinceId, district: input.district, districtId: input.districtId, ward: input.ward, wardCode: input.wardCode, street: input.street, subtotalVnd: quoteSubtotalVnd - quoteDiscountVnd, quantity: quoteQuantity })
  let replayed = false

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

      const transactionQuantity = activeItems.reduce((total, item) => total + item.quantity, 0)
      const transactionPayloadHash = hashCheckoutPayload(input, activeItems.map((item) => ({ bookId: item.bookId, quantity: item.quantity })))
      if (subtotalVnd - discountVnd !== quoteSubtotalVnd - quoteDiscountVnd || transactionQuantity !== quoteQuantity || transactionPayloadHash !== checkoutPayloadHash) {
        throw new HttpError(409, 'Giỏ hàng vừa thay đổi trong lúc tính phí giao hàng. Vui lòng kiểm tra lại báo giá và thử lại.', 'CART_CHANGED_DURING_CHECKOUT')
      }
      const shippingVnd = shipping.shippingFee
      const totalVnd = subtotalVnd - discountVnd + shippingVnd
      if (totalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng vượt giới hạn lưu trữ hợp lệ.', 'INVALID_ORDER_TOTAL')
      if (!Number.isSafeInteger(totalVnd) || totalVnd <= 0) throw new HttpError(400, 'Tổng thanh toán không hợp lệ.', 'INVALID_ORDER_TOTAL')
      const paymentMethod = input.paymentMethod
      const generatedOrderNumber = orderNumber()
      const created = await tx.order.create({
        data: {
          orderNumber: generatedOrderNumber, userId, ...(idempotencyKey ? { idempotencyKey, idempotencyHash } : {}), promotionId, status: paymentMethod === PaymentMethod.VNPAY ? OrderStatus.PENDING_PAYMENT : OrderStatus.PLACED,
          paymentMethod, subtotalVnd, discountVnd, shippingVnd, totalVnd,
          shippingProvider: input.shippingProvider, carrierName: input.shippingProvider, trackingCode: null, shippingTrackingUrl: null,
          inventoryReservedAt: new Date(),
          recipient: input.recipient, phone: input.phone, province: input.province, provinceId: input.provinceId, district: input.district, districtId: input.districtId, ward: input.ward, wardCode: input.wardCode, street: input.street,
          customerNote: input.customerNote || null,
          items: { create: activeItems.map(({ book, quantity }) => ({ bookId: book.id, titleSnapshot: book.title, authorSnapshot: book.author, coverSnapshot: book.coverUrl, priceVnd: effectiveBookPrice(book), quantity })) },
          payment: { create: { method: paymentMethod, status: PaymentStatus.UNPAID, providerOrderCode: paymentMethod === PaymentMethod.VNPAY ? generatedOrderNumber : null, expiresAt: paymentMethod === PaymentMethod.VNPAY ? expiresAt : null } },
        },
        include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } },
      })
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } })
      return created
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15_000 })
  } catch (error) {
    if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
      const existingOrder = await findIdempotentReplay(findExisting, idempotencyHash!, 3, 100)
      if (existingOrder) {
        order = existingOrder
        replayed = true
      } else if (error.code === 'P2034') {
        throw new HttpError(409, 'Đơn hàng đang được xử lý đồng thời. Vui lòng kiểm tra giỏ hàng và thử lại.', 'CHECKOUT_CONFLICT')
      } else {
        throw error
      }
    } else {
      if (error instanceof HttpError) throw error
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new HttpError(409, 'Đơn hàng đang được xử lý đồng thời. Vui lòng kiểm tra giỏ hàng và thử lại.', 'CHECKOUT_CONFLICT')
      throw error
    }
  }
  if (replayed) return { order, replayed }
  if (order.paymentMethod === PaymentMethod.VNPAY) {
    try {
      const checkoutUrl = buildVnpayPaymentUrl({ orderNumber: order.payment?.providerOrderCode ?? order.orderNumber, totalVnd: order.totalVnd, ipAddress })
      await prisma.payment.update({ where: { orderId: order.id }, data: { checkoutUrl } })
      order = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    } catch (error) {
      await releaseOrderInventory(order.id, PaymentStatus.FAILED)
      console.error('VNPay checkout URL creation failed', error)
      if (error instanceof HttpError) throw error
      throw new HttpError(502, 'Không thể tạo liên kết thanh toán VNPay. Vui lòng thử lại hoặc chọn COD.', 'VNPAY_CREATE_FAILED')
    }
  }

  if (order.paymentMethod === PaymentMethod.COD) {
    await createShippingForOrder(order.id)
    order = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    void prisma.systemSetting.findUnique({ where: { key: 'notifications' }, select: { value: true } }).then((emailSettings) => {
      const options = emailSettings?.value && typeof emailSettings.value === 'object' && !Array.isArray(emailSettings.value) ? emailSettings.value as Record<string, unknown> : {}
      if (options.autoOrderEmail !== false) void sendOrderConfirmationEmail(order.user.email, order).catch((error) => console.error('Order confirmation email failed', error))
    }).catch((error) => console.error('Order email settings lookup failed', error))
  }
  return { order, replayed }
}

export async function getCheckoutQuote(userId: string, promotionCode?: string | null, address: { shippingProvider?: ShippingProvider; recipient?: string; phone?: string; province?: string; provinceId?: number | null; district?: string; districtId?: number | null; ward?: string; wardCode?: string | null; street?: string } = {}) {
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
  const shippingOptions = await getShippingQuotes({ ...address, province: address.province ?? '', subtotalVnd: subtotalVnd - discountVnd, quantity: cart.items.reduce((total, item) => total + item.quantity, 0) })
  const shipping = shippingOptions.find((option) => option.provider === (address.shippingProvider ?? 'GHN'))
  if (!shipping) throw new HttpError(400, 'Đơn vị vận chuyển này chưa phục vụ địa chỉ đã chọn.', 'SHIPPING_PROVIDER_UNAVAILABLE')
  const shippingVnd = shipping.shippingFee
  const totalVnd = subtotalVnd - discountVnd + shippingVnd
  if (totalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng vượt giới hạn lưu trữ hợp lệ.', 'INVALID_ORDER_TOTAL')
  return { subtotalVnd, discountVnd, shippingVnd, totalVnd, promotion, shippingQuote: shipping, shippingOptions }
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
    const cancelled = await tx.order.updateMany({ where: { id: order.id, status: order.status, paymentStatus: { not: PaymentStatus.PAID } }, data: { status: OrderStatus.CANCELLED, cancelledAt: new Date(), paymentStatus: order.paymentMethod === PaymentMethod.VNPAY ? PaymentStatus.FAILED : order.paymentStatus } })
    if (cancelled.count !== 1) throw new HttpError(409, 'Đơn hàng vừa được cập nhật và không thể hủy trực tuyến.', 'ORDER_NOT_CANCELLABLE')
    if (order.inventoryReservedAt) await restoreOrderInventory(tx, order.items)
    await releasePromotionUsage(tx, order.promotionId)
    if (order.payment) await tx.payment.update({ where: { id: order.payment.id }, data: { status: order.paymentMethod === PaymentMethod.VNPAY ? PaymentStatus.FAILED : order.paymentStatus } })
    return order
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  await cancelShippingForOrder(result)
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

export async function updateAdminOrder(orderId: string, nextStatus: OrderStatus, actorName?: string, reason?: string, manualTrackingCode?: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true } })
    if (!existing) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
    if (!allowedTransitions[existing.status].includes(nextStatus)) throw new HttpError(409, 'Trạng thái đơn hàng không thể chuyển theo bước này.', 'INVALID_ORDER_TRANSITION')
    if (nextStatus === OrderStatus.CANCELLED && existing.paymentStatus === PaymentStatus.PAID) throw new HttpError(409, 'Đơn đã thanh toán cần xử lý hoàn tiền trước khi hủy.', 'REFUND_REQUIRED')

    if (nextStatus === OrderStatus.SHIPPED) assertShipmentReadyForHandoff({ provider: existing.shippingProvider, shipmentStatus: existing.shipmentStatus, trackingCode: existing.trackingCode, manualTrackingCode })
    const deliveredAt = existing.paidAt ?? new Date()
    const cancellationPaymentStatus = existing.paymentMethod === PaymentMethod.VNPAY && existing.paymentStatus !== PaymentStatus.PAID ? PaymentStatus.FAILED : existing.paymentStatus
    const normalizedManualCode = manualTrackingCode?.trim()
    const changed = await tx.order.updateMany({ where: { id: orderId, status: existing.status }, data: { status: nextStatus, ...(nextStatus === OrderStatus.CANCELLED ? { cancelledAt: new Date(), paymentStatus: cancellationPaymentStatus } : {}), ...(nextStatus === OrderStatus.SHIPPED && normalizedManualCode ? { carrierName: existing.shippingProvider, trackingCode: normalizedManualCode, shipmentStatus: ShipmentStatus.CREATED, shipmentAttemptedAt: new Date(), shipmentError: null, shippingTrackingUrl: null } : {}), ...(nextStatus === OrderStatus.SHIPPED && !existing.trackingCode && !normalizedManualCode ? { carrierName: 'GHN' } : {}), ...(nextStatus === OrderStatus.DELIVERED && existing.paymentMethod === PaymentMethod.COD ? { paymentStatus: PaymentStatus.PAID, paidAt: deliveredAt } : {}) } })
    if (changed.count !== 1) throw new HttpError(409, 'Đơn hàng vừa được cập nhật. Vui lòng tải lại trước khi tiếp tục.', 'ORDER_STATUS_CONFLICT')
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, payment: true, user: { select: { email: true } } } })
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
  if (nextStatus === OrderStatus.CANCELLED) await cancelShippingForOrder(updated)
  if (nextStatus === OrderStatus.SHIPPED) {
    await createShippingForOrder(orderId)
    const shipped = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, payment: true, user: { select: { email: true } } } })
    if (shipped.shipmentStatus === ShipmentStatus.CREATED && shipped.trackingCode && !/^(LLM|AHA)\d/i.test(shipped.trackingCode)) void sendOrderShippingEmail(shipped.user.email, shipped).catch((error) => console.error('Order shipping email failed', error))
    return shipped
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

export async function expirePendingVnpayOrders(now = new Date()) {
  const candidates = await prisma.order.findMany({
    where: expiredVnpayOrdersWhere(now),
    select: { id: true, orderNumber: true, paymentMethod: true, status: true, paymentStatus: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
    take: 100,
  })
  const reason = 'Thanh toán VNPay hết hạn sau 15 phút.'
  return sweepExpiredVnpayOrders(candidates, (order) => markOrderPaymentFailed(
    order.id,
    `expired:${order.orderNumber}`,
    `vnpay-expired-${order.id}`,
    { reason, expiredAt: now.toISOString(), ttlMs: VNPAY_PAYMENT_TTL_MS },
    reason,
  ), now)
}

export async function markOrderPaid(orderId: string, reference: string, eventId: string, payload?: Prisma.InputJsonValue) {
  const confirmation = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { payment: true } })
    if (!order?.payment) throw new HttpError(404, 'Payment not found.', 'PAYMENT_NOT_FOUND')
    const decision = decideVnpaySettlement({ orderStatus: order.status, paymentStatus: order.paymentStatus, paymentReference: order.payment.providerRef, incomingReference: reference })
    if (decision === 'IDEMPOTENT') return null
    if (decision === 'REJECT') throw new HttpError(409, 'Payment state or reference does not allow settlement.', 'PAYMENT_STATE_CONFLICT')
    const now = new Date()
    await tx.paymentEvent.create({ data: { paymentId: order.payment.id, providerEventId: eventId, payload: payload ?? { reference } } })
    if (decision === 'LATE_PAYMENT_RECONCILIATION') {
      const latePayment = await tx.order.updateMany({ where: { id: order.id, status: OrderStatus.CANCELLED, paymentStatus: { not: PaymentStatus.PAID } }, data: { paymentStatus: PaymentStatus.PAID, paidAt: now, latePaymentAt: now } })
      if (latePayment.count !== 1) throw new HttpError(409, 'Order changed during late-payment reconciliation.', 'PAYMENT_STATE_CONFLICT')
      const paid = await tx.payment.updateMany({ where: { id: order.payment.id, status: { in: [PaymentStatus.UNPAID, PaymentStatus.FAILED] } }, data: { status: PaymentStatus.PAID, providerRef: reference, paidAt: now, lastWebhookAt: now } })
      if (paid.count !== 1) throw new HttpError(409, 'Payment changed during reconciliation.', 'PAYMENT_STATE_CONFLICT')
      await tx.orderNote.create({ data: { orderId: order.id, authorName: 'VNPay', content: `Late VNPay payment ${reference} arrived after cancellation. Reconciliation/refund is required.` } })
      return null
    }
    if (order.payment.status !== PaymentStatus.UNPAID) throw new HttpError(409, 'Payment is no longer eligible for settlement.', 'PAYMENT_STATE_CONFLICT')
    const transitioned = await tx.order.updateMany({ where: { id: order.id, status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.PLACED] }, paymentStatus: PaymentStatus.UNPAID }, data: { paymentStatus: PaymentStatus.PAID, paidAt: now, status: OrderStatus.PLACED } })
    if (transitioned.count !== 1) throw new HttpError(409, 'Order changed during settlement; VNPay may retry the IPN.', 'PAYMENT_STATE_CONFLICT')
    const paymentUpdated = await tx.payment.updateMany({ where: { id: order.payment.id, status: PaymentStatus.UNPAID }, data: { status: PaymentStatus.PAID, providerRef: reference, paidAt: now, lastWebhookAt: now } })
    if (paymentUpdated.count !== 1) throw new HttpError(409, 'Payment changed during settlement; VNPay may retry the IPN.', 'PAYMENT_STATE_CONFLICT')
    return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { email: true } } } })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  if (confirmation) {
    await createShippingForOrder(confirmation.id)
    void prisma.systemSetting.findUnique({ where: { key: 'notifications' }, select: { value: true } }).then((emailSettings) => {
      const options = emailSettings?.value && typeof emailSettings.value === 'object' && !Array.isArray(emailSettings.value) ? emailSettings.value as Record<string, unknown> : {}
      if (options.autoOrderEmail !== false) void sendOrderConfirmationEmail(confirmation.user.email, confirmation).catch((error) => console.error('VNPay order confirmation email failed', error))
    }).catch((error) => console.error('VNPay order email settings lookup failed', error))
  }
}
export async function markOrderPaymentFailed(orderId: string, reference: string, eventId: string, payload: Prisma.InputJsonValue, reason: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (await tx.paymentEvent.findUnique({ where: { providerEventId: eventId }, select: { id: true } })) return false
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true } })
      if (!order?.payment) throw new HttpError(404, 'Không tìm thấy giao dịch.', 'PAYMENT_NOT_FOUND')
      await tx.paymentEvent.create({ data: { paymentId: order.payment.id, providerEventId: eventId, payload } })
      return applyVnpayFailure(tx, order, reference, reason, restoreOrderInventory, releasePromotionUsage)
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false
    throw error
  }
}
