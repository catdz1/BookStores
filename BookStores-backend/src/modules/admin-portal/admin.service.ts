import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma, UserRole } from '../../generated/prisma/client.js'
import { env, hasPayosConfig } from '../../config/env.js'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { effectiveBookPrice } from '../../lib/book-pricing.js'
import { createPayosLink, getPayosClient } from '../../services/payos.service.js'
import { slugify } from '../catalog/catalog.service.js'
import { customerTier } from './admin.schemas.js'
import { getEffectiveMaintenanceSettings } from '../settings/maintenance-state.service.js'
import { reserveOrderInventory, restoreOrderInventory } from '../orders/order-inventory.js'

const orderInclude = { items: { include: { book: { select: { isbn: true } } } }, payment: true, user: { select: { id: true, email: true, fullName: true, phone: true } }, notes: { orderBy: { createdAt: 'desc' as const } } }

function configuredLowStockThreshold(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 10
  const threshold = (value as Record<string, unknown>).lowStockThreshold
  return typeof threshold === 'number' && Number.isSafeInteger(threshold) && threshold >= 0 ? threshold : 10
}

export async function getDashboard(period: '7d' | '30d' | 'year' = '7d') {
  const now = new Date()
  const start = new Date(now)
  if (period === 'year') { start.setMonth(0, 1); start.setHours(0, 0, 0, 0) }
  else { start.setDate(start.getDate() - (period === '30d' ? 29 : 6)); start.setHours(0, 0, 0, 0) }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const previousWeekStart = new Date(now.getTime() - 14 * 86_400_000)
  const currentWeekStart = new Date(now.getTime() - 7 * 86_400_000)
  const [monthly, previousMonth, newOrdersCount, previousNewOrdersCount, pendingOrderCount, bookCount, customerCount, newCustomersCount, previousNewCustomersCount, categoryCount, inventory, revenueOrders, orderCounts, lowStockBooks, recentOrders] = await Promise.all([
    prisma.order.aggregate({ where: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.DELIVERED, placedAt: { gte: monthStart } }, _sum: { totalVnd: true } }),
    prisma.order.aggregate({ where: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.DELIVERED, placedAt: { gte: previousMonthStart, lt: monthStart } }, _sum: { totalVnd: true } }),
    prisma.order.count({ where: { status: { in: [OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT] }, createdAt: { gte: currentWeekStart } } }),
    prisma.order.count({ where: { status: { in: [OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT] }, createdAt: { gte: previousWeekStart, lt: currentWeekStart } } }),
    prisma.order.count({ where: { status: { in: [OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT] } } }),
    prisma.book.count(), prisma.user.count({ where: { role: UserRole.CUSTOMER } }),
    prisma.user.count({ where: { role: UserRole.CUSTOMER, createdAt: { gte: currentWeekStart } } }),
    prisma.user.count({ where: { role: UserRole.CUSTOMER, createdAt: { gte: previousWeekStart, lt: currentWeekStart } } }),
    prisma.category.count({ where: { active: true } }),
    prisma.book.findMany({ select: { stock: true, lowStockThreshold: true, status: true, active: true } }),
    prisma.order.findMany({ where: { placedAt: { gte: start, lte: now }, status: OrderStatus.DELIVERED, paymentStatus: PaymentStatus.PAID }, select: { placedAt: true, totalVnd: true } }),
    prisma.order.findMany({ where: { placedAt: { gte: start, lte: now }, status: OrderStatus.DELIVERED }, select: { placedAt: true } }),
    prisma.book.findMany({ where: { status: { not: 'HIDDEN' } }, orderBy: [{ stock: 'asc' }, { updatedAt: 'desc' }], take: 1000, include: { category: { select: { id: true, name: true } } } }),
    prisma.order.findMany({ take: 10, orderBy: { createdAt: 'desc' }, include: orderInclude }),
  ])
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  const notificationOptions = await getEffectiveMaintenanceSettings()
  const lowStockThreshold = configuredLowStockThreshold(notificationOptions)
  const bucketCount = period === 'year' ? 12 : period === '30d' ? 30 : 7
  const series = Array.from({ length: bucketCount }, (_, index) => {
    const date = new Date(start)
    if (period === 'year') date.setMonth(start.getMonth() + index)
    else date.setDate(start.getDate() + index)
    const key = period === 'year' ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : date.toISOString().slice(0, 10)
    const inBucket = (value: Date) => period === 'year' ? value.getFullYear() === date.getFullYear() && value.getMonth() === date.getMonth() : value.toISOString().slice(0, 10) === key
    return { date: key, revenueVnd: revenueOrders.filter((order) => inBucket(order.placedAt)).reduce((sum, order) => sum + order.totalVnd, 0), orderCount: orderCounts.filter((order) => inBucket(order.placedAt)).length }
  })
  const stockSummary = {
    total: inventory.length,
    active: inventory.filter((book) => book.active && book.status === 'ACTIVE').length,
    lowStock: inventory.filter((book) => book.status !== 'HIDDEN' && book.stock > 0 && book.stock <= lowStockThreshold).length,
    outOfStock: inventory.filter((book) => book.status !== 'HIDDEN' && book.stock === 0).length,
  }
  return {
    monthlyRevenueVnd: monthly._sum.totalVnd ?? 0,
    lowStockThreshold,
    shippingFeeVnd: Number.isSafeInteger(paymentOptions.shippingFeeVnd) ? Number(paymentOptions.shippingFeeVnd) : env.SHIPPING_FEE_VND,
    freeShippingThresholdVnd: Number.isSafeInteger(paymentOptions.freeShippingThresholdVnd) ? Number(paymentOptions.freeShippingThresholdVnd) : env.FREE_SHIPPING_THRESHOLD_VND,
    previousMonthRevenueVnd: previousMonth._sum.totalVnd ?? 0,
    newOrdersCount,
    previousNewOrdersCount,
    pendingOrderCount,
    bookCount,
    customerCount,
    newCustomersCount,
    previousNewCustomersCount,
    categoryCount,
    stockSummary,
    period,
    series,
    lowStockBooks: notificationOptions.lowStockAlerts === false ? [] : lowStockBooks.filter((book) => book.stock > 0 && book.stock <= lowStockThreshold && book.status !== 'HIDDEN').slice(0, 4),
    recentOrders,
  }
}

export async function listAdminBooks(query: { q?: string; categoryId?: string; stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock'; sort: string; page: number; limit: number }) {
  const conditions: Prisma.BookWhereInput[] = []
  const where: Prisma.BookWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.stockStatus === 'in_stock' ? { stock: { gt: 0 } } : {}),
  }
  if (query.q) conditions.push({ OR: [{ title: { contains: query.q, mode: 'insensitive' } }, { author: { contains: query.q, mode: 'insensitive' } }, { isbn: { contains: query.q, mode: 'insensitive' } }] })
  if (query.stockStatus === 'out_of_stock') conditions.push({ OR: [{ stock: 0 }, { status: 'OUT_OF_STOCK' }] })
  if (conditions.length) where.AND = conditions
  const orderBy = query.sort === 'oldest' ? { createdAt: 'asc' as const } : query.sort === 'title_asc' ? { title: 'asc' as const } : query.sort === 'title_desc' ? { title: 'desc' as const } : query.sort === 'price_asc' ? { priceVnd: 'asc' as const } : query.sort === 'price_desc' ? { priceVnd: 'desc' as const } : query.sort === 'stock_asc' ? { stock: 'asc' as const } : query.sort === 'stock_desc' ? { stock: 'desc' as const } : { updatedAt: 'desc' as const }
  if (query.stockStatus === 'low_stock') {
    const all = await prisma.book.findMany({ where: { ...where, stock: { gt: 0 }, status: { not: 'HIDDEN' } }, include: { category: true }, orderBy })
    const settings = await getEffectiveMaintenanceSettings()
    const lowStockThreshold = configuredLowStockThreshold(settings)
    const filtered = all.filter((item) => item.stock <= lowStockThreshold)
    const items = filtered.slice((query.page - 1) * query.limit, query.page * query.limit)
    return { items, pagination: { page: query.page, limit: query.limit, total: filtered.length, pages: Math.ceil(filtered.length / query.limit) } }
  }
  const [items, total] = await prisma.$transaction([prisma.book.findMany({ where, include: { category: true }, orderBy, skip: (query.page - 1) * query.limit, take: query.limit }), prisma.book.count({ where })])
  return { items, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } }
}

export async function createAdminBook(input: Record<string, unknown>) {
  const data = input as Prisma.BookUncheckedCreateInput
  const { status, active, title, ...rest } = data
  return prisma.book.create({ data: { ...rest, title, slug: slugify(title), status: status ?? (active === false ? 'HIDDEN' : data.stock === 0 ? 'OUT_OF_STOCK' : 'ACTIVE'), active: status === 'HIDDEN' ? false : active ?? true } })
}

export async function updateAdminBook(id: string, input: Record<string, unknown>) {
  const data = input as Prisma.BookUncheckedUpdateInput
  const { status, active, title, ...rest } = data
  const existing = await prisma.book.findUniqueOrThrow({ where: { id }, select: { status: true } })
  const statusValue = status ?? (active === false ? 'HIDDEN' : active === true ? 'ACTIVE' : typeof data.stock === 'number' && data.stock === 0 ? existing.status === 'HIDDEN' ? 'HIDDEN' : 'OUT_OF_STOCK' : typeof data.stock === 'number' && existing.status === 'OUT_OF_STOCK' ? 'ACTIVE' : undefined)
  return prisma.book.update({ where: { id }, data: { ...rest, ...(title ? { title, slug: slugify(title as string) } : {}), ...(statusValue ? { status: statusValue, active: statusValue !== 'HIDDEN' } : active !== undefined ? { active } : {}) } })
}

export async function adjustBookStock(id: string, stock: number) {
  const existing = await prisma.book.findUniqueOrThrow({ where: { id }, select: { status: true } })
  const status = existing.status === 'HIDDEN' ? 'HIDDEN' : stock === 0 ? 'OUT_OF_STOCK' : existing.status === 'OUT_OF_STOCK' ? 'ACTIVE' : existing.status
  return prisma.book.update({ where: { id }, data: { stock, status } })
}

export async function listAdminOrders(query: { status?: OrderStatus | OrderStatus[]; paymentMethod?: 'COD' | 'PAYOS'; from?: Date; to?: Date; q?: string; page: number; limit: number }) {
  const to = query.to ? new Date(query.to) : undefined
  to?.setHours(23, 59, 59, 999)
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: Array.isArray(query.status) ? { in: query.status } : query.status } : {}), ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
    ...(query.from || to ? { createdAt: { ...(query.from ? { gte: query.from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    ...(query.q ? { OR: [{ orderNumber: { contains: query.q, mode: 'insensitive' } }, { recipient: { contains: query.q, mode: 'insensitive' } }, { phone: { contains: query.q } }, { user: { is: { email: { contains: query.q, mode: 'insensitive' } } } }, { user: { is: { fullName: { contains: query.q, mode: 'insensitive' } } } }] } : {}),
  }
  const [items, total, placed, pendingPayment, processing, shipped, delivered, cancelled] = await prisma.$transaction([
    prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit }), prisma.order.count({ where }),
    prisma.order.count({ where: { status: OrderStatus.PLACED } }), prisma.order.count({ where: { status: OrderStatus.PENDING_PAYMENT } }),
    prisma.order.count({ where: { status: OrderStatus.PROCESSING } }), prisma.order.count({ where: { status: OrderStatus.SHIPPED } }),
    prisma.order.count({ where: { status: OrderStatus.DELIVERED } }), prisma.order.count({ where: { status: OrderStatus.CANCELLED } }),
  ])
  const statusCounts: Record<OrderStatus, number> = { PLACED: placed, PENDING_PAYMENT: pendingPayment, PROCESSING: processing, SHIPPED: shipped, DELIVERED: delivered, CANCELLED: cancelled }
  return { items, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) }, statusCounts, completedOrdersTotal: delivered }
}

export async function getAdminOrder(id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude })
  if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
  const [orderCount, spending] = await Promise.all([
    prisma.order.count({ where: { userId: order.userId, status: { not: OrderStatus.CANCELLED } } }),
    prisma.order.aggregate({ where: { userId: order.userId, status: { not: OrderStatus.CANCELLED }, paymentStatus: PaymentStatus.PAID }, _sum: { totalVnd: true } }),
  ])
  const totalSpentVnd = spending._sum.totalVnd ?? 0
  return { ...order, customerSummary: { orderCount, totalSpentVnd, tier: customerTier(orderCount, totalSpentVnd) } }
}

export async function updateAdminShipment(id: string, input: { carrierName?: string | null; trackingCode?: string | null }) {
  if (!await prisma.order.findUnique({ where: { id }, select: { id: true } })) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
  return prisma.order.update({ where: { id }, data: { carrierName: input.carrierName || null, trackingCode: input.trackingCode || null }, include: orderInclude })
}

export async function createAdminOrder(input: {
  userId: string; paymentMethod: 'COD' | 'PAYOS'; recipient: string; phone: string; province: string; district: string; ward: string; street: string; customerNote?: string | null
  items: Array<{ bookId: string; quantity: number }>
}) {
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  if (input.paymentMethod === PaymentMethod.COD && paymentOptions.codEnabled === false) throw new HttpError(409, 'Phương thức COD đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  const payosEnabled = typeof paymentOptions.payosEnabled === 'boolean' ? paymentOptions.payosEnabled : typeof paymentOptions.vietQrEnabled === 'boolean' ? paymentOptions.vietQrEnabled : hasPayosConfig()
  if (input.paymentMethod === PaymentMethod.PAYOS && !payosEnabled) throw new HttpError(409, 'Phương thức PayOS / VietQR đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  if (input.paymentMethod === PaymentMethod.PAYOS && !hasPayosConfig()) throw new HttpError(503, 'Thanh toán PayOS chưa được cấu hình.', 'PAYOS_NOT_CONFIGURED')
  const expiresAt = new Date(Date.now() + 15 * 60_000)
  const makeOrderNumber = () => `BS-${Date.now().toString().slice(-8)}-${randomInt(100, 999)}`
  const makePaymentCode = () => randomInt(1_000_000_000, 9_999_999_999)
  let order: Prisma.OrderGetPayload<{ include: { items: true; payment: true; user: { select: { id: true; email: true; fullName: true } } } }>
  try {
    order = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findFirst({ where: { id: input.userId, role: UserRole.CUSTOMER, isActive: true }, select: { id: true, email: true, fullName: true } })
      if (!user) throw new HttpError(400, 'Khách hàng không tồn tại hoặc đang bị khóa.', 'INVALID_CUSTOMER')
      const books = await tx.book.findMany({ where: { id: { in: input.items.map((item) => item.bookId) }, active: true, status: 'ACTIVE' } })
      if (books.length !== input.items.length) throw new HttpError(409, 'Một hoặc nhiều cuốn sách không còn được kinh doanh.', 'BOOK_UNAVAILABLE')
      const byId = new Map(books.map((book) => [book.id, book]))
      const requestedByBook = new Map<string, number>()
      for (const item of input.items) requestedByBook.set(item.bookId, (requestedByBook.get(item.bookId) ?? 0) + item.quantity)
      for (const [bookId, quantity] of requestedByBook) {
        const book = byId.get(bookId)!
        if (book.stock < quantity) throw new HttpError(409, 'Không đủ tồn kho cho sách: ' + book.title + '. Còn ' + book.stock + ' cuốn.', 'INSUFFICIENT_STOCK')
      }
      await reserveOrderInventory(tx, input.items.map((item) => ({ bookId: item.bookId, quantity: item.quantity, titleSnapshot: byId.get(item.bookId)?.title ?? 'Sách' })))
      const subtotalVnd = input.items.reduce((sum, item) => {
        const book = byId.get(item.bookId)!
        return sum + effectiveBookPrice(book) * item.quantity
      }, 0)
      if (!Number.isSafeInteger(subtotalVnd) || subtotalVnd <= 0) throw new HttpError(400, 'Tổng tiền đơn hàng không hợp lệ.', 'INVALID_ORDER_TOTAL')
      const shippingVnd = subtotalVnd >= (Number.isSafeInteger(paymentOptions.freeShippingThresholdVnd) ? Number(paymentOptions.freeShippingThresholdVnd) : env.FREE_SHIPPING_THRESHOLD_VND) ? 0 : Number.isSafeInteger(paymentOptions.shippingFeeVnd) ? Number(paymentOptions.shippingFeeVnd) : env.SHIPPING_FEE_VND
      const totalVnd = subtotalVnd + shippingVnd
      return tx.order.create({
        data: {
          orderNumber: makeOrderNumber(), userId: user.id,
          status: input.paymentMethod === PaymentMethod.PAYOS ? OrderStatus.PENDING_PAYMENT : OrderStatus.PLACED,
          paymentMethod: input.paymentMethod, subtotalVnd, discountVnd: 0, shippingVnd, totalVnd,
          inventoryReservedAt: new Date(),
          recipient: input.recipient, phone: input.phone, province: input.province, district: input.district, ward: input.ward, street: input.street,
          customerNote: input.customerNote || null,
          items: { create: input.items.map((item) => { const book = byId.get(item.bookId)!; return { bookId: book.id, titleSnapshot: book.title, authorSnapshot: book.author, coverSnapshot: book.coverUrl, priceVnd: effectiveBookPrice(book), quantity: item.quantity } }) },
          payment: { create: { method: input.paymentMethod, status: PaymentStatus.UNPAID, providerOrderCode: input.paymentMethod === PaymentMethod.PAYOS ? String(makePaymentCode()) : null, expiresAt: input.paymentMethod === PaymentMethod.PAYOS ? expiresAt : null } },
        },
        include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } },
      })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  } catch (error) {
    if (error instanceof HttpError) throw error
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new HttpError(409, 'Kho sách vừa được cập nhật bởi giao dịch khác. Vui lòng tải lại và thử lại.', 'ORDER_INVENTORY_CONFLICT')
    throw error
  }

  if (order.paymentMethod === PaymentMethod.PAYOS) {
    try {
      const link = await createPayosLink({
        orderCode: Number(order.payment?.providerOrderCode), amount: order.totalVnd, orderNumber: order.orderNumber,
        items: order.items.map((item) => ({ name: item.titleSnapshot, quantity: item.quantity, price: item.priceVnd })),
        recipient: order.recipient, phone: order.phone, address: `${order.street}, ${order.ward}, ${order.district}, ${order.province}`,
        email: order.user.email, expiresAt: Math.floor(expiresAt.getTime() / 1000),
      })
      await prisma.payment.update({ where: { orderId: order.id }, data: { providerRef: link.paymentLinkId, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode, expiresAt: link.expiredAt ? new Date(link.expiredAt * 1000) : expiresAt } })
      order = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    } catch {
      try { await getPayosClient().paymentRequests.cancel(Number(order.payment?.providerOrderCode), 'Admin order creation failed') } catch { /* The provider link may not have been created. */ }
      await prisma.$transaction(async (tx) => {
        const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true, payment: true } })
        if (!current || current.status !== OrderStatus.PENDING_PAYMENT) return
        const cancelled = await tx.order.updateMany({ where: { id: current.id, status: OrderStatus.PENDING_PAYMENT }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED, cancelledAt: new Date() } })
        if (cancelled.count !== 1) return
        if (current.inventoryReservedAt) await restoreOrderInventory(tx, current.items)
        if (current.payment) await tx.payment.update({ where: { id: current.payment.id }, data: { status: PaymentStatus.FAILED } })
      })
      throw new HttpError(502, 'Không thể tạo liên kết PayOS. Hãy thử lại hoặc chọn COD.', 'PAYOS_CREATE_FAILED')
    }
  }
  return order
}

export async function listAdminCustomers(query: { q?: string; segment?: 'loyal' | 'new' | 'potential' | 'blocked'; sort: 'spending_desc' | 'orders_desc' | 'newest'; page: number; limit: number }) {
  const users = await prisma.user.findMany({ where: { role: UserRole.CUSTOMER }, orderBy: { createdAt: 'desc' } })
  const customerIds = users.map((user) => user.id)
  const orders = customerIds.length ? await prisma.order.findMany({ where: { userId: { in: customerIds }, status: { not: OrderStatus.CANCELLED } }, orderBy: { createdAt: 'desc' }, select: { userId: true, totalVnd: true, createdAt: true, paymentStatus: true } }) : []
  const byCustomer = new Map<string, typeof orders>()
  for (const order of orders) byCustomer.set(order.userId, [...(byCustomer.get(order.userId) ?? []), order])
  const mapped = users.map((user) => {
    const customerOrders = byCustomer.get(user.id) ?? []
    const paidOrders = customerOrders.filter((order) => order.paymentStatus === PaymentStatus.PAID)
    const totalSpentVnd = paidOrders.reduce((sum, order) => sum + order.totalVnd, 0)
    return { id: user.id, email: user.email, fullName: user.fullName, phone: user.phone, isActive: user.isActive, createdAt: user.createdAt, orderCount: customerOrders.length, totalSpentVnd, latestOrderAt: customerOrders[0]?.createdAt ?? null, tier: customerTier(customerOrders.length, totalSpentVnd) }
  })
  const now = new Date(); const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const paidOrderValues = orders.filter((order) => order.paymentStatus === PaymentStatus.PAID)
  const summary = {
    totalCustomers: users.length,
    newCustomersThisMonth: users.filter((user) => user.createdAt >= monthStart).length,
    loyalCustomers: mapped.filter((customer) => customer.tier === 'VIP' || customer.tier === 'Thân thiết').length,
    averageOrderValueVnd: paidOrderValues.length ? Math.round(paidOrderValues.reduce((sum, order) => sum + order.totalVnd, 0) / paidOrderValues.length) : 0,
  }
  const search = query.q?.toLocaleLowerCase('vi-VN')
  let filtered = mapped.filter((customer) => !search || [customer.fullName, customer.email, customer.phone ?? ''].some((value) => value.toLocaleLowerCase('vi-VN').includes(search)))
  if (query.segment === 'blocked') filtered = filtered.filter((customer) => !customer.isActive)
  else {
    filtered = filtered.filter((customer) => customer.isActive)
    if (query.segment === 'loyal') filtered = filtered.filter((customer) => customer.tier === 'VIP' || customer.tier === 'Thân thiết')
    if (query.segment === 'new') filtered = filtered.filter((customer) => customer.orderCount === 0)
    if (query.segment === 'potential') filtered = filtered.filter((customer) => customer.orderCount > 0 && customer.tier === 'Thành viên')
  }
  filtered.sort(query.sort === 'spending_desc' ? (a, b) => b.totalSpentVnd - a.totalSpentVnd : query.sort === 'orders_desc' ? (a, b) => b.orderCount - a.orderCount : (a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  const total = filtered.length
  return { items: filtered.slice((query.page - 1) * query.limit, query.page * query.limit), pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) }, summary }
}

export async function getAdminCustomer(id: string) {
  const user = await prisma.user.findFirst({ where: { id, role: UserRole.CUSTOMER }, select: { id: true, email: true, fullName: true, phone: true, isActive: true, createdAt: true } })
  if (!user) throw new HttpError(404, 'Không tìm thấy khách hàng.', 'CUSTOMER_NOT_FOUND')
  const orders = await prisma.order.findMany({ where: { userId: id }, include: orderInclude, orderBy: { createdAt: 'desc' }, take: 50 })
  const validOrders = orders.filter((order) => order.status !== OrderStatus.CANCELLED)
  const totalSpentVnd = validOrders.filter((order) => order.paymentStatus === PaymentStatus.PAID).reduce((sum, order) => sum + order.totalVnd, 0)
  return { customer: { ...user, orderCount: validOrders.length, totalSpentVnd, tier: customerTier(validOrders.length, totalSpentVnd) }, orders }
}

export async function createAdminCustomer(input: { fullName: string; email: string; phone?: string | null; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() }, select: { id: true } })
  if (existing) throw new HttpError(409, 'Email này đã được đăng ký.', 'EMAIL_EXISTS')
  const passwordHash = await bcrypt.hash(input.password, 12)
  try {
    return await prisma.user.create({ data: { fullName: input.fullName, email: input.email.toLowerCase(), phone: input.phone || null, passwordHash }, select: { id: true, fullName: true, email: true, phone: true, isActive: true, createdAt: true } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new HttpError(409, 'Email hoặc số điện thoại đã được sử dụng.', 'CUSTOMER_ALREADY_EXISTS')
    throw error
  }
}

export async function updateAdminCustomer(id: string, input: { fullName: string; phone?: string | null }) {
  const existing = await prisma.user.findFirst({ where: { id, role: UserRole.CUSTOMER }, select: { id: true } })
  if (!existing) throw new HttpError(404, 'Không tìm thấy khách hàng.', 'CUSTOMER_NOT_FOUND')
  return prisma.user.update({ where: { id }, data: { fullName: input.fullName, phone: input.phone || null }, select: { id: true, fullName: true, email: true, phone: true, isActive: true } })
}

export async function getAdminSettings() {
  const [items, notifications] = await Promise.all([
    prisma.systemSetting.findMany({ orderBy: { key: 'asc' } }),
    getEffectiveMaintenanceSettings(),
  ])
  return Object.fromEntries([...items.map(({ key, value }) => [key, value] as const), ['notifications', notifications] as const])
}

export async function saveAdminSettings(settings: Record<string, unknown>) {
  const normalizedSettings = { ...settings }
  const notificationValue = normalizedSettings.notifications
  if (notificationValue && typeof notificationValue === 'object' && !Array.isArray(notificationValue)) {
    const notifications = notificationValue as Record<string, unknown>
    normalizedSettings.notifications = notifications.maintenanceMode === true
      ? { ...notifications, scheduledMaintenanceAt: null }
      : notifications
  }

  await prisma.$transaction(Object.entries(normalizedSettings).map(([key, value]) => prisma.systemSetting.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue },
    update: { value: value as Prisma.InputJsonValue },
  })))

  return getAdminSettings()
}

export async function changeAdminPassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findFirst({ where: { id: userId, role: UserRole.ADMIN }, select: { id: true, passwordHash: true } })
  if (!user) throw new HttpError(404, 'Không tìm thấy tài khoản quản trị.', 'ADMIN_NOT_FOUND')
  if (!user.passwordHash || !await bcrypt.compare(currentPassword, user.passwordHash)) throw new HttpError(400, 'Mật khẩu hiện tại không chính xác.', 'INVALID_CURRENT_PASSWORD')
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(newPassword, 12) } })
}

export async function setAdminCustomerStatus(id: string, isActive: boolean) {
  const existing = await prisma.user.findFirst({ where: { id, role: UserRole.CUSTOMER }, select: { id: true } })
  if (!existing) throw new HttpError(404, 'Không tìm thấy khách hàng.', 'CUSTOMER_NOT_FOUND')
  return prisma.user.update({ where: { id }, data: { isActive }, select: { id: true, email: true, fullName: true, isActive: true } })
}

export async function listAdminCategories() {
  const [items, soldItems] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { books: true } } } }),
    prisma.orderItem.findMany({ where: { order: { status: OrderStatus.DELIVERED }, bookId: { not: null } }, select: { quantity: true, book: { select: { categoryId: true } } } }),
  ])
  const soldByCategory = new Map<string, number>()
  for (const item of soldItems) if (item.book) soldByCategory.set(item.book.categoryId, (soldByCategory.get(item.book.categoryId) ?? 0) + item.quantity)
  return { items: items.map((category) => ({ ...category, soldCount: soldByCategory.get(category.id) ?? 0 })) }
}

export async function deleteAdminBook(id: string) {
  return prisma.book.update({ where: { id }, data: { active: false, status: 'HIDDEN' } })
}
