import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma, UserRole } from '../../generated/prisma/client.js'
import { env, hasVnpayConfig } from '../../config/env.js'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { effectiveBookPrice } from '../../lib/book-pricing.js'
import { buildVnpayPaymentUrl } from '../../services/vnpay.service.js'
import { slugify } from '../catalog/catalog.service.js'
import { customerTier } from './admin.schemas.js'
import { getEffectiveMaintenanceSettings } from '../settings/maintenance-state.service.js'
import { reserveOrderInventory, restoreOrderInventory } from '../orders/order-inventory.js'
import { getShippingQuote, shippingService } from '../../services/shipping.service.js'
import { createShippingForOrder } from '../orders/ghn-order.service.js'
import { sendOrderShippingEmail } from '../../services/email.service.js'
import { sendOrderConfirmationEmail } from '../../services/email.service.js'

const orderInclude = { items: { include: { book: { select: { isbn: true } } } }, payment: true, user: { select: { id: true, email: true, fullName: true, phone: true } }, notes: { orderBy: { createdAt: 'desc' as const } } }
const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh'
const VIETNAM_UTC_OFFSET_MS = 7 * 60 * 60 * 1000
type CalendarDate = { year: number; month: number; day: number }
type DashboardBucket = { date: string; label: string; rangeLabel: string; startKey: string; endKey: string; startAt: Date; endAt: Date }

function vietnamDateParts(value: Date): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: VIETNAM_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value)
  const part = (type: 'year' | 'month' | 'day') => Number(parts.find((item) => item.type === type)?.value)
  return { year: part('year'), month: part('month'), day: part('day') }
}

function dateKey(value: CalendarDate) {
  return `${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`
}

function addCalendarDays(value: CalendarDate, days: number): CalendarDate {
  const date = new Date(Date.UTC(value.year, value.month - 1, value.day + days))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

function vietnamMidnightUtc(value: CalendarDate) {
  return new Date(Date.UTC(value.year, value.month - 1, value.day) - VIETNAM_UTC_OFFSET_MS)
}

function shortVietnamDate(value: CalendarDate) {
  return new Intl.DateTimeFormat('vi-VN', { timeZone: VIETNAM_TIME_ZONE, day: '2-digit', month: '2-digit' }).format(vietnamMidnightUtc(value))
}

function dashboardBuckets(period: '7d' | '30d' | 'year', today: CalendarDate): DashboardBucket[] {
  const makeBucket = (start: CalendarDate, end: CalendarDate, label: string, rangeLabel: string): DashboardBucket => ({
    date: dateKey(start), label, rangeLabel, startKey: dateKey(start), endKey: dateKey(end), startAt: vietnamMidnightUtc(start), endAt: vietnamMidnightUtc(end),
  })

  if (period === '7d') {
    const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay()
    const monday = addCalendarDays(today, -((weekday + 6) % 7))
    const labels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN']
    return labels.map((label, index) => {
      const start = addCalendarDays(monday, index)
      const end = addCalendarDays(start, 1)
      return makeBucket(start, end, label, shortVietnamDate(start))
    })
  }

  if (period === '30d') {
    const daysInMonth = new Date(Date.UTC(today.year, today.month, 0)).getUTCDate()
    const weekCount = Math.ceil(daysInMonth / 7)
    return Array.from({ length: weekCount }, (_, index) => {
      const firstDay = index * 7 + 1
      const lastDay = Math.min(firstDay + 6, daysInMonth)
      const start = { year: today.year, month: today.month, day: firstDay }
      const last = { year: today.year, month: today.month, day: lastDay }
      const end = addCalendarDays(last, 1)
      return makeBucket(start, end, `Tuần ${index + 1}`, `${shortVietnamDate(start)} - ${shortVietnamDate(last)}`)
    })
  }

  return Array.from({ length: 12 }, (_, index) => {
    const start = { year: today.year, month: index + 1, day: 1 }
    const end = index === 11 ? { year: today.year + 1, month: 1, day: 1 } : { year: today.year, month: index + 2, day: 1 }
    const last = addCalendarDays(end, -1)
    return makeBucket(start, end, `T${index + 1}`, `${shortVietnamDate(start)} - ${shortVietnamDate(last)}`)
  })
}

function ordersByBucket<T extends { placedAt: Date }>(buckets: DashboardBucket[], orders: T[]) {
  return buckets.map((bucket) => orders.filter((order) => {
    const key = dateKey(vietnamDateParts(order.placedAt))
    return key >= bucket.startKey && key < bucket.endKey
  }))
}

function configuredLowStockThreshold(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 10
  const threshold = (value as Record<string, unknown>).lowStockThreshold
  return typeof threshold === 'number' && Number.isSafeInteger(threshold) && threshold >= 0 ? threshold : 10
}

export async function getDashboard(period: '7d' | '30d' | 'year' = '7d') {
  const now = new Date()
  const today = vietnamDateParts(now)
  const buckets = dashboardBuckets(period, today)
  const monthStart = vietnamMidnightUtc({ year: today.year, month: today.month, day: 1 })
  const previousMonthStart = vietnamMidnightUtc(today.month === 1 ? { year: today.year - 1, month: 12, day: 1 } : { year: today.year, month: today.month - 1, day: 1 })
  const currentSevenDayStart = vietnamMidnightUtc(addCalendarDays(today, -6))
  const previousSevenDayStart = vietnamMidnightUtc(addCalendarDays(today, -13))
  const firstBucket = buckets[0]!
  const lastBucket = buckets[buckets.length - 1]!
  const chartStart = firstBucket.startAt
  const chartEnd = new Date(Math.min(lastBucket.endAt.getTime(), now.getTime()))
  const [monthly, previousMonth, newOrdersCount, previousNewOrdersCount, pendingOrderCount, bookCount, customerCount, newCustomersCount, previousNewCustomersCount, categoryCount, inventory, revenueOrders, orderCounts, lowStockBooks, recentOrders] = await Promise.all([
    prisma.order.aggregate({ where: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.DELIVERED, placedAt: { gte: monthStart, lte: now } }, _sum: { totalVnd: true } }),
    prisma.order.aggregate({ where: { paymentStatus: PaymentStatus.PAID, status: OrderStatus.DELIVERED, placedAt: { gte: previousMonthStart, lt: monthStart } }, _sum: { totalVnd: true } }),
    prisma.order.count({ where: { status: { in: [OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT] }, createdAt: { gte: currentSevenDayStart, lte: now } } }),
    prisma.order.count({ where: { status: { in: [OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT] }, createdAt: { gte: previousSevenDayStart, lt: currentSevenDayStart } } }),
    prisma.order.count({ where: { status: { in: [OrderStatus.PLACED, OrderStatus.PENDING_PAYMENT] } } }),
    prisma.book.count(), prisma.user.count({ where: { role: UserRole.CUSTOMER } }),
    prisma.user.count({ where: { role: UserRole.CUSTOMER, createdAt: { gte: currentSevenDayStart, lte: now } } }),
    prisma.user.count({ where: { role: UserRole.CUSTOMER, createdAt: { gte: previousSevenDayStart, lt: currentSevenDayStart } } }),
    prisma.category.count({ where: { active: true } }),
    prisma.book.findMany({ select: { stock: true, lowStockThreshold: true, status: true, active: true } }),
    prisma.order.findMany({ where: { placedAt: { gte: chartStart, lte: chartEnd }, status: OrderStatus.DELIVERED, paymentStatus: PaymentStatus.PAID }, select: { placedAt: true, totalVnd: true } }),
    prisma.order.findMany({ where: { placedAt: { gte: chartStart, lte: chartEnd }, status: OrderStatus.DELIVERED }, select: { placedAt: true } }),
    prisma.book.findMany({ where: { status: { not: 'HIDDEN' } }, orderBy: [{ stock: 'asc' }, { updatedAt: 'desc' }], take: 1000, include: { category: { select: { id: true, name: true } } } }),
    prisma.order.findMany({ take: 10, orderBy: { createdAt: 'desc' }, include: orderInclude }),
  ])
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  const notificationOptions = await getEffectiveMaintenanceSettings()
  const lowStockThreshold = configuredLowStockThreshold(notificationOptions)
  const revenueByBucket = ordersByBucket(buckets, revenueOrders)
  const countsByBucket = ordersByBucket(buckets, orderCounts)
  const series = buckets.map((bucket, index) => ({
    date: bucket.date,
    label: bucket.label,
    rangeLabel: bucket.rangeLabel,
    revenueVnd: revenueByBucket[index]!.reduce((sum, order) => sum + order.totalVnd, 0),
    orderCount: countsByBucket[index]!.length,
  }))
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

export async function listAdminOrders(query: { status?: OrderStatus | OrderStatus[]; paymentMethod?: 'COD' | 'VNPAY'; from?: Date; to?: Date; q?: string; page: number; limit: number }) {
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

export async function createAdminOrder(input: {
  userId: string; paymentMethod: 'COD' | 'VNPAY'; shippingProvider: 'GHN' | 'LALAMOVE' | 'AHAMOVE'; recipient: string; phone: string; province: string; provinceId: number; district: string; districtId: number; ward: string; wardCode: string; street: string; customerNote?: string | null
  items: Array<{ bookId: string; quantity: number }>
}, ipAddress = '127.0.0.1') {
  const paymentSettings = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const paymentOptions = paymentSettings?.value && typeof paymentSettings.value === 'object' && !Array.isArray(paymentSettings.value) ? paymentSettings.value as Record<string, unknown> : {}
  if (input.paymentMethod === PaymentMethod.COD && paymentOptions.codEnabled === false) throw new HttpError(409, 'Phương thức COD đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  const vnpayEnabled = typeof paymentOptions.vnpayEnabled === 'boolean' ? paymentOptions.vnpayEnabled : hasVnpayConfig()
  if (input.paymentMethod === PaymentMethod.VNPAY && !vnpayEnabled) throw new HttpError(409, 'Phương thức VNPay đang tạm ngưng.', 'PAYMENT_METHOD_DISABLED')
  if (input.paymentMethod === PaymentMethod.VNPAY && !hasVnpayConfig()) throw new HttpError(503, 'Thanh toán VNPay chưa được cấu hình.', 'VNPAY_NOT_CONFIGURED')
  const expiresAt = new Date(Date.now() + 15 * 60_000)
  const quoteBooks = await prisma.book.findMany({ where: { id: { in: input.items.map((item) => item.bookId) }, active: true, status: 'ACTIVE' } })
  if (quoteBooks.length !== input.items.length) throw new HttpError(409, 'Một hoặc nhiều sách không còn được kinh doanh.', 'BOOK_UNAVAILABLE')
  const quoteBookById = new Map(quoteBooks.map((book) => [book.id, book]))
  const quoteSubtotalVnd = input.items.reduce((sum, item) => sum + effectiveBookPrice(quoteBookById.get(item.bookId)!) * item.quantity, 0)
  const shippingQuote = await getShippingQuote({ provider: input.shippingProvider, recipient: input.recipient, phone: input.phone, province: input.province, provinceId: input.provinceId, district: input.district, districtId: input.districtId, ward: input.ward, wardCode: input.wardCode, street: input.street, subtotalVnd: quoteSubtotalVnd, quantity: input.items.reduce((total, item) => total + item.quantity, 0) })
  const makeOrderNumber = () => `BS-${Date.now().toString().slice(-8)}-${randomInt(100, 999)}`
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
      if (!Number.isSafeInteger(subtotalVnd) || subtotalVnd <= 0 || subtotalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng không hợp lệ.', 'INVALID_ORDER_TOTAL')
      if (subtotalVnd !== quoteSubtotalVnd) throw new HttpError(409, 'Giá sách vừa thay đổi trong lúc tính phí vận chuyển. Vui lòng thử lại.', 'ORDER_PRICE_CHANGED')
      const shippingVnd = shippingQuote.shippingFee
      const totalVnd = subtotalVnd + shippingVnd
      if (!Number.isSafeInteger(totalVnd) || totalVnd > 2_147_483_647) throw new HttpError(400, 'Tổng tiền đơn hàng không hợp lệ.', 'INVALID_ORDER_TOTAL')
      const generatedOrderNumber = makeOrderNumber()
      return tx.order.create({
        data: {
          orderNumber: generatedOrderNumber, userId: user.id,
          status: input.paymentMethod === PaymentMethod.VNPAY ? OrderStatus.PENDING_PAYMENT : OrderStatus.PLACED,
          paymentMethod: input.paymentMethod, subtotalVnd, discountVnd: 0, shippingVnd, totalVnd, shippingProvider: input.shippingProvider, carrierName: input.shippingProvider, trackingCode: null, shippingTrackingUrl: null,
          inventoryReservedAt: new Date(),
          recipient: input.recipient, phone: input.phone, province: input.province, provinceId: input.provinceId, district: input.district, districtId: input.districtId, ward: input.ward, wardCode: input.wardCode, street: input.street,
          customerNote: input.customerNote || null,
          items: { create: input.items.map((item) => { const book = byId.get(item.bookId)!; return { bookId: book.id, titleSnapshot: book.title, authorSnapshot: book.author, coverSnapshot: book.coverUrl, priceVnd: effectiveBookPrice(book), quantity: item.quantity } }) },
          payment: { create: { method: input.paymentMethod, status: PaymentStatus.UNPAID, providerOrderCode: input.paymentMethod === PaymentMethod.VNPAY ? generatedOrderNumber : null, expiresAt: input.paymentMethod === PaymentMethod.VNPAY ? expiresAt : null } },
        },
        include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } },
      })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15_000 })
  } catch (error) {
    if (error instanceof HttpError) throw error
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new HttpError(409, 'Kho sách vừa được cập nhật bởi giao dịch khác. Vui lòng tải lại và thử lại.', 'ORDER_INVENTORY_CONFLICT')
    throw error
  }

  if (order.paymentMethod === PaymentMethod.VNPAY) {
    try {
      const checkoutUrl = buildVnpayPaymentUrl({ orderNumber: order.payment?.providerOrderCode ?? order.orderNumber, totalVnd: order.totalVnd, ipAddress })
      await prisma.payment.update({ where: { orderId: order.id }, data: { checkoutUrl } })
      order = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    } catch {
      await prisma.$transaction(async (tx) => {
        const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true, payment: true } })
        if (!current || current.status !== OrderStatus.PENDING_PAYMENT) return
        const cancelled = await tx.order.updateMany({ where: { id: current.id, status: OrderStatus.PENDING_PAYMENT }, data: { status: OrderStatus.CANCELLED, paymentStatus: PaymentStatus.FAILED, cancelledAt: new Date() } })
        if (cancelled.count !== 1) return
        if (current.inventoryReservedAt) await restoreOrderInventory(tx, current.items)
        if (current.payment) await tx.payment.update({ where: { id: current.payment.id }, data: { status: PaymentStatus.FAILED } })
      })
      throw new HttpError(502, 'Không thể tạo liên kết VNPay. Hãy thử lại hoặc chọn COD.', 'VNPAY_CREATE_FAILED')
    }
  }
  if (order.paymentMethod === PaymentMethod.COD) {
    await createShippingForOrder(order.id)
    order = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, payment: true, user: { select: { id: true, email: true, fullName: true } } } })
    void prisma.systemSetting.findUnique({ where: { key: 'notifications' }, select: { value: true } }).then((emailSettings) => {
      const options = emailSettings?.value && typeof emailSettings.value === 'object' && !Array.isArray(emailSettings.value) ? emailSettings.value as Record<string, unknown> : {}
      if (options.autoOrderEmail !== false) void sendOrderConfirmationEmail(order.user.email, order).catch((error) => console.error('Admin order confirmation email failed', error))
    }).catch((error) => console.error('Admin order email settings lookup failed', error))
  }
  return order
}

export async function retryOrderShipment(orderId: string, address: { districtId?: number; wardCode?: string; district?: string; ward?: string } = {}) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, shipmentStatus: true, shipmentAttemptedAt: true, status: true } })
  if (!order) throw new HttpError(404, 'Order not found.', 'ORDER_NOT_FOUND')
  const stalePending = order.shipmentStatus === 'PENDING' && (!order.shipmentAttemptedAt || order.shipmentAttemptedAt.getTime() <= Date.now() - 120_000)
  if (order.shipmentStatus !== 'FAILED' && !stalePending) throw new HttpError(409, 'Chỉ có thể thử lại vận đơn lỗi hoặc đang bị treo quá 2 phút.', 'SHIPMENT_NOT_RETRYABLE')
  if (address.districtId !== undefined && address.wardCode) {
    const stateWhere = order.shipmentStatus === 'FAILED'
      ? { shipmentStatus: 'FAILED' as const }
      : { shipmentStatus: 'PENDING' as const, OR: [{ shipmentAttemptedAt: { lt: new Date(Date.now() - 120_000) } }, { shipmentAttemptedAt: null }] }
    const updated = await prisma.order.updateMany({ where: { id: orderId, status: { not: OrderStatus.CANCELLED }, ...stateWhere }, data: { districtId: address.districtId, wardCode: address.wardCode, ...(address.district ? { district: address.district } : {}), ...(address.ward ? { ward: address.ward } : {}) } })
    if (updated.count !== 1) throw new HttpError(409, 'Đơn hàng vừa được xử lý bởi tiến trình khác. Hãy tải lại trước khi thử lại.', 'SHIPMENT_RETRY_CONFLICT')
  }
  await createShippingForOrder(orderId)
  const refreshed = await prisma.order.findUnique({ where: { id: orderId }, include: { user: { select: { email: true } } } })
  if (refreshed?.status === OrderStatus.SHIPPED && refreshed.shipmentStatus === 'CREATED' && refreshed.trackingCode) void sendOrderShippingEmail(refreshed.user.email, refreshed).catch((error) => console.error('Order shipping email failed after shipment retry', error))
  return { order: await getAdminOrder(orderId) }
}

export async function syncShippingOrderStatus(orderId: string) {
  const current = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true, user: { select: { email: true } } } })
  if (!current) throw new HttpError(404, 'Order not found.', 'ORDER_NOT_FOUND')
  if (!current.trackingCode) throw new HttpError(409, 'Order has no shipping tracking code.', 'SHIPPING_TRACKING_NOT_FOUND')
  const detail = await shippingService.detail(current.shippingProvider, current.trackingCode)
  const rawStatus = detail.rawStatus
  const nextStatus = detail.orderStatus ? OrderStatus[detail.orderStatus] : current.status
  let changed = false
  if (nextStatus !== current.status) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({ where: { id: current.id, status: current.status }, data: {
        status: nextStatus,
        ...(nextStatus === OrderStatus.CANCELLED ? { cancelledAt: new Date(), ...(current.paymentStatus === PaymentStatus.UNPAID ? { paymentStatus: PaymentStatus.FAILED } : {}) } : {}),
        ...(nextStatus === OrderStatus.DELIVERED && current.paymentMethod === PaymentMethod.COD ? { paymentStatus: PaymentStatus.PAID, paidAt: current.paidAt ?? new Date() } : {}),
      } })
      if (updated.count !== 1) throw new HttpError(409, 'Order changed during shipping sync. Retry the sync.', 'ORDER_STATUS_CONFLICT')
      if (nextStatus === OrderStatus.CANCELLED) {
        if (current.inventoryReservedAt) await restoreOrderInventory(tx, current.items)
        if (current.promotionId) await tx.promotion.updateMany({ where: { id: current.promotionId, usageCount: { gt: 0 } }, data: { usageCount: { decrement: 1 } } })
        if (current.payment && current.paymentStatus === PaymentStatus.UNPAID) await tx.payment.update({ where: { id: current.payment.id }, data: { status: PaymentStatus.FAILED } })
      }
      if (nextStatus === OrderStatus.DELIVERED && current.paymentMethod === PaymentMethod.COD && current.payment) await tx.payment.update({ where: { id: current.payment.id }, data: { status: PaymentStatus.PAID, paidAt: current.payment.paidAt ?? current.paidAt ?? new Date() } })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    changed = true
  }
  const order = await getAdminOrder(orderId)
  if (changed && nextStatus === OrderStatus.SHIPPED) void sendOrderShippingEmail(current.user.email, order).catch((error) => console.error('Order shipping email failed', error))
  return { order, provider: current.shippingProvider, rawStatus, changed }
}

export const syncGhnOrderStatus = syncShippingOrderStatus
export async function listAdminCustomers(query: { q?: string; segment?: 'loyal' | 'new' | 'potential' | 'blocked'; sort: 'spending_desc' | 'orders_desc' | 'books_desc' | 'newest'; page: number; limit: number }) {
  const users = await prisma.user.findMany({ where: { role: UserRole.CUSTOMER }, orderBy: { createdAt: 'desc' } })
  const customerIds = users.map((user) => user.id)
  const orders = customerIds.length ? await prisma.order.findMany({ where: { userId: { in: customerIds }, status: { not: OrderStatus.CANCELLED } }, orderBy: { createdAt: 'desc' }, select: { userId: true, totalVnd: true, createdAt: true, paymentStatus: true, items: { select: { quantity: true } } } }) : []
  const byCustomer = new Map<string, typeof orders>()
  for (const order of orders) byCustomer.set(order.userId, [...(byCustomer.get(order.userId) ?? []), order])
  const mapped = users.map((user) => {
    const customerOrders = byCustomer.get(user.id) ?? []
    const paidOrders = customerOrders.filter((order) => order.paymentStatus === PaymentStatus.PAID)
    const totalSpentVnd = paidOrders.reduce((sum, order) => sum + order.totalVnd, 0)
    const totalBooksPurchased = customerOrders.reduce((sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0)
    return { id: user.id, email: user.email, fullName: user.fullName, phone: user.phone, isActive: user.isActive, createdAt: user.createdAt, orderCount: customerOrders.length, totalBooksPurchased, totalSpentVnd, latestOrderAt: customerOrders[0]?.createdAt ?? null, tier: customerTier(customerOrders.length, totalSpentVnd) }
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
  filtered.sort(query.sort === 'spending_desc' ? (a, b) => b.totalSpentVnd - a.totalSpentVnd : query.sort === 'books_desc' ? (a, b) => b.totalBooksPurchased - a.totalBooksPurchased : query.sort === 'orders_desc' ? (a, b) => b.orderCount - a.orderCount : (a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  const total = filtered.length
  return { items: filtered.slice((query.page - 1) * query.limit, query.page * query.limit), pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) }, summary }
}

export async function getAdminCustomer(id: string) {
  const user = await prisma.user.findFirst({ where: { id, role: UserRole.CUSTOMER }, select: { id: true, email: true, fullName: true, phone: true, isActive: true, createdAt: true } })
  if (!user) throw new HttpError(404, 'Không tìm thấy khách hàng.', 'CUSTOMER_NOT_FOUND')
  const orders = await prisma.order.findMany({ where: { userId: id }, include: orderInclude, orderBy: { createdAt: 'desc' }, take: 50 })
  const validOrders = orders.filter((order) => order.status !== OrderStatus.CANCELLED)
  const totalSpentVnd = validOrders.filter((order) => order.paymentStatus === PaymentStatus.PAID).reduce((sum, order) => sum + order.totalVnd, 0)
  const totalBooksPurchased = validOrders.reduce((sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0)
  return { customer: { ...user, orderCount: validOrders.length, totalBooksPurchased, totalSpentVnd, tier: customerTier(validOrders.length, totalSpentVnd) }, orders }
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
  try {
    return await prisma.user.update({ where: { id }, data: { fullName: input.fullName, phone: input.phone || null }, select: { id: true, fullName: true, email: true, phone: true, isActive: true } })
  } catch (error) {
    if (input.phone && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new HttpError(409, 'Số điện thoại này đã được tài khoản khác sử dụng.', 'PHONE_EXISTS')
    throw error
  }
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
  const now = new Date()
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(newPassword, 12), tokenVersion: { increment: 1 } } }),
    prisma.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } }),
  ])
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
