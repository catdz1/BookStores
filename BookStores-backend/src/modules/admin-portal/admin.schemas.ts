import { z } from 'zod'
import { OrderStatus, PaymentMethod } from '../../generated/prisma/client.js'
import { isVietnamesePhone, normalizeVietnamesePhone } from '../../lib/vietnam-phone.js'

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable()
const nonnegativeInt = z.number().int().min(0).max(1_000_000)

export const adminBookSchema = z.object({
  title: z.string().trim().min(1).max(240), author: z.string().trim().min(1).max(160),
  publisher: optionalText(200), translator: optionalText(160), isbn: optionalText(32), sku: optionalText(64), cloudinaryId: optionalText(255),
  description: z.string().trim().min(1).max(20_000), coverUrl: z.string().url().optional().nullable(),
  galleryImages: z.array(z.string().url()).max(20).default([]), featuredTags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  language: z.string().trim().min(1).max(40).default('Tiếng Việt'), format: z.string().trim().min(1).max(40).default('Bìa mềm'),
  publishedYear: z.number().int().min(1000).max(2100).optional().nullable(), pageCount: z.number().int().positive().max(100_000).optional().nullable(),
  priceVnd: z.number().int().positive().max(100_000_000), salePrice: nonnegativeInt.optional().nullable(), compareAtVnd: nonnegativeInt.optional().nullable(),
  stock: nonnegativeInt, lowStockThreshold: nonnegativeInt.default(10), featured: z.boolean().default(false), active: z.boolean().default(true),
  status: z.enum(['ACTIVE', 'HIDDEN', 'OUT_OF_STOCK']).optional(), categoryId: z.string().min(1),
}).superRefine((input, ctx) => {
  if (input.salePrice != null && input.salePrice >= input.priceVnd) ctx.addIssue({ code: 'custom', path: ['salePrice'], message: 'Giá khuyến mãi phải thấp hơn giá niêm yết.' })
})

export const bookListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(), categoryId: z.string().optional(), stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock']).optional(),
  sort: z.enum(['newest', 'oldest', 'title_asc', 'title_desc', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const orderListQuerySchema = z.object({
  status: z.preprocess((value) => typeof value === 'string' && value.includes(',') ? value.split(',') : value, z.union([z.nativeEnum(OrderStatus), z.array(z.nativeEnum(OrderStatus)).min(1).max(6)])).optional(), paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(), q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine((input) => !input.from || !input.to || input.from <= input.to, { path: ['to'], message: 'Ngày kết thúc phải sau ngày bắt đầu.' })

export const customerQuerySchema = z.object({ q: z.string().trim().max(100).optional(), segment: z.enum(['loyal', 'new', 'potential', 'blocked']).optional(), sort: z.enum(['spending_desc', 'orders_desc', 'books_desc', 'newest']).default('newest'), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) })
const bcryptPassword = z.string().min(10).max(64).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Mật khẩu vượt quá độ dài an toàn của bcrypt.')
const optionalVnPhone = z.string().trim().max(24).transform(normalizeVietnamesePhone).refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.')
export const customerCreateSchema = z.object({ fullName: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254), phone: optionalVnPhone.optional().nullable(), password: bcryptPassword })
export const customerUpdateSchema = z.object({ fullName: z.string().trim().min(2).max(120), phone: optionalVnPhone.optional().nullable() })
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(64).refine((value) => Buffer.byteLength(value, 'utf8') <= 72), newPassword: bcryptPassword })
export const statusInputSchema = z.object({ status: z.nativeEnum(OrderStatus), reason: z.string().trim().max(1000).optional(), manualTrackingCode: z.string().trim().min(3).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/).optional() })
export const retryShipmentSchema = z.object({ districtId: z.number().int().positive().optional(), wardCode: z.string().trim().min(1).max(20).optional(), district: z.string().trim().min(1).max(120).optional(), ward: z.string().trim().min(1).max(120).optional() }).superRefine((input, ctx) => {
  if ((input.districtId === undefined) !== (input.wardCode === undefined)) ctx.addIssue({ code: 'custom', path: ['districtId'], message: 'Cần cung cấp đồng thời mã quận và mã phường GHN.' })
})
export const activeInputSchema = z.object({ isActive: z.boolean() })
export const orderNoteSchema = z.object({ content: z.string().trim().min(1).max(5000) })
export const testEmailSchema = z.object({ toEmail: z.string().trim().email().max(254) })
export const adminOrderSchema = z.object({
  userId: z.string().min(1),
  paymentMethod: z.nativeEnum(PaymentMethod),
  shippingProvider: z.enum(['GHN', 'LALAMOVE', 'AHAMOVE']).default('GHN'),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).transform(normalizeVietnamesePhone).refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.'),
  province: z.string().trim().min(1).max(100),
    provinceId: z.number().int().positive(),
  district: z.string().trim().min(1).max(100),
    districtId: z.number().int().positive(),
  ward: z.string().trim().min(1).max(100),
    wardCode: z.string().trim().min(1).max(24),
  street: z.string().trim().min(3).max(200),
  customerNote: z.string().trim().max(1000).optional().nullable(),
  items: z.array(z.object({ bookId: z.string().min(1), quantity: z.number().int().min(1).max(99) })).min(1).max(50),
}).superRefine((input, ctx) => {
  if (new Set(input.items.map((item) => item.bookId)).size !== input.items.length) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Mỗi đầu sách chỉ được xuất hiện một lần.' })
})
export const categorySchema = z.object({ name: z.string().trim().min(2).max(100), slug: z.string().trim().min(2).max(120).optional(), summary: optionalText(500), description: optionalText(5000), active: z.boolean().default(true), sortOrder: z.number().int().min(0).default(0), showInMenu: z.boolean().default(true) })
export const reorderCategoriesSchema = z.object({ categoryIds: z.array(z.string().min(1)).min(1).max(100) })
export const editorialSchema = z.object({ slug: z.string().trim().min(2).max(180), title: z.string().trim().min(2).max(240), excerpt: z.string().trim().min(1).max(1000), content: z.string().trim().min(1).max(100_000), category: z.string().trim().min(2).max(100), authorName: z.string().trim().min(2).max(160), readTimeMinutes: z.number().int().positive().max(300), coverImage: z.string().url().optional().nullable(), isFeatured: z.boolean().default(false), featuredBookSlugs: z.array(z.string().trim().min(1).max(180)).max(30).default([]), publishedAt: z.coerce.date() })
export const settingsSchema = z.object({ settings: z.record(z.string().trim().min(1).max(120), z.unknown()) }).superRefine(({ settings }, ctx) => {
  const notifications = settings.notifications
  if (!notifications || typeof notifications !== 'object' || Array.isArray(notifications)) return
  const notificationSettings = notifications as Record<string, unknown>
  const threshold = notificationSettings.lowStockThreshold
  if (threshold !== undefined && (typeof threshold !== 'number' || !Number.isSafeInteger(threshold) || threshold < 0)) {
    ctx.addIssue({ code: 'custom', path: ['settings', 'notifications', 'lowStockThreshold'], message: 'Ngưỡng tồn kho phải là số nguyên không âm.' })
  }
  if (notificationSettings.maintenanceMode !== undefined && typeof notificationSettings.maintenanceMode !== 'boolean') {
    ctx.addIssue({ code: 'custom', path: ['settings', 'notifications', 'maintenanceMode'], message: 'Maintenance mode must be a boolean.' })
  }
  const scheduledMaintenanceAt = notificationSettings.scheduledMaintenanceAt
  if (scheduledMaintenanceAt !== undefined && scheduledMaintenanceAt !== null && (typeof scheduledMaintenanceAt !== 'string' || !z.string().datetime({ offset: true }).safeParse(scheduledMaintenanceAt).success)) {
    ctx.addIssue({ code: 'custom', path: ['settings', 'notifications', 'scheduledMaintenanceAt'], message: 'Scheduled maintenance must be a valid ISO 8601 timestamp or null.' })
  }
})

export function customerTier(orderCount: number, totalSpentVnd: number) {
  if (totalSpentVnd >= 10_000_000 || orderCount >= 10) return 'VIP'
  if (totalSpentVnd >= 2_000_000 || orderCount >= 3) return 'Thân thiết'
  return 'Thành viên'
}
