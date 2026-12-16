import axios, { type InternalAxiosRequestConfig } from 'axios'
import { z } from 'zod'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-Client-App': import.meta.env.VITE_APP_ROLE || 'admin' },
})

const ADMIN_TAB_SESSION_KEY = 'admin_tab_session'
type RetriableRequest = InternalAxiosRequestConfig & { authRefreshRetried?: boolean }
let refreshInFlight: Promise<void> | undefined

function notifySessionEnded() {
  window.sessionStorage.removeItem(ADMIN_TAB_SESSION_KEY)
  window.dispatchEvent(new Event('admin-auth-expired'))
}

apiClient.interceptors.response.use((response) => response, async (error: unknown) => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) return Promise.reject(error)
  const request = error.config as RetriableRequest
  const path = request.url ?? ''
  if (/\/auth\/(login|register|google|refresh|logout|password-reset)$/.test(path) || request.authRefreshRetried) return Promise.reject(error)

  if (window.sessionStorage.getItem(ADMIN_TAB_SESSION_KEY) !== 'active') {
    notifySessionEnded()
    return Promise.reject(error)
  }

  request.authRefreshRetried = true
  try {
    refreshInFlight ??= apiClient.post('/auth/refresh').then(() => undefined).finally(() => { refreshInFlight = undefined })
    await refreshInFlight
    return await apiClient.request(request)
  } catch (refreshError) {
    try { await apiClient.post('/auth/logout') } catch { /* clear local state even if the API is unavailable */ }
    notifySessionEnded()
    return Promise.reject(refreshError)
  }
})

export type ApiEnvelope<T> = { success: boolean; data: T; message?: string }

const userSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  role: z.enum(['CUSTOMER', 'ADMIN']),
  phone: z.string().nullable().optional(),
})

const envelopeSchema = <T extends z.ZodType>(data: T) => z.object({ success: z.boolean(), data })

export type AdminUser = z.infer<typeof userSchema>
export type AdminBook = {
  id: string; title: string; slug: string; author: string; publisher: string | null; translator: string | null; isbn: string | null; sku: string | null
  description: string; coverUrl: string | null; cloudinaryId: string | null; galleryImages: string[]; featuredTags: string[]; language: string; format: string; publishedYear: number | null; pageCount: number | null
  priceVnd: number; compareAtVnd: number | null; salePrice: number | null; stock: number; lowStockThreshold: number; status: 'ACTIVE' | 'HIDDEN' | 'OUT_OF_STOCK'; active: boolean; featured: boolean; categoryId: string
  category: { id: string; name: string; slug: string }
}
export type AdminBookInput = Omit<AdminBook, 'id' | 'slug' | 'category'> & { isbn: string; categoryId: string }
export type AdminCategory = { id: string; name: string; slug: string; summary: string | null; description: string | null; active: boolean; sortOrder: number; showInMenu: boolean; soldCount: number; _count?: { books: number } }
export type AdminCategoryRecord = Omit<AdminCategory, 'soldCount' | '_count'>
export type AdminCustomer = { id: string; email: string; fullName: string; phone: string | null; isActive: boolean; createdAt: string; orderCount: number; totalBooksPurchased: number; totalSpentVnd: number; latestOrderAt: string | null; tier: string }
export type EditorialPost = { id: string; slug: string; title: string; excerpt: string; content: string; category: string; authorName: string; readTimeMinutes: number; coverImage: string | null; isFeatured: boolean; featuredBookSlugs: string[]; publishedAt: string; createdAt: string; updatedAt: string }
export type CustomerSummary = { totalCustomers: number; newCustomersThisMonth: number; loyalCustomers: number; averageOrderValueVnd: number }
export type OrderStatus = 'PENDING_PAYMENT' | 'PLACED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export type AdminOrder = {
  id: string; orderNumber: string; status: OrderStatus; paymentStatus: 'UNPAID' | 'PAID' | 'FAILED' | 'REFUNDED'; paymentMethod: 'COD' | 'VNPAY'
  subtotalVnd: number; discountVnd: number; shippingVnd: number; totalVnd: number; recipient: string; phone: string; province: string; provinceId: number | null; district: string; districtId: number | null; ward: string; wardCode: string | null; street: string; customerNote: string | null
  shippingProvider?: 'GHN' | 'LALAMOVE' | 'AHAMOVE'; shippingTrackingUrl?: string | null; carrierName: string | null; trackingCode: string | null; shipmentStatus: 'NOT_CREATED' | 'PENDING' | 'CREATED' | 'FAILED'; shipmentError: string | null; latePaymentAt?: string | null
  placedAt: string; createdAt: string; updatedAt: string; cancelledAt: string | null; paidAt: string | null
  user: { id: string; email: string; fullName: string; phone: string | null }
  items: Array<{ id: string; bookId: string | null; titleSnapshot: string; authorSnapshot: string; coverSnapshot: string | null; priceVnd: number; quantity: number; book?: { isbn: string | null } | null }>
  payment: { id: string; method: 'COD' | 'VNPAY'; status: 'UNPAID' | 'PAID' | 'FAILED' | 'REFUNDED'; providerRef: string | null; checkoutUrl: string | null; qrCode: string | null; paidAt: string | null } | null
  notes: Array<{ id: string; authorName: string; content: string; createdAt: string }>
  customerSummary?: { orderCount: number; totalSpentVnd: number; tier: string }
}
export type Dashboard = {
  monthlyRevenueVnd: number
  lowStockThreshold: number
  shippingFeeVnd: number
  freeShippingThresholdVnd: number
  previousMonthRevenueVnd: number
  newOrdersCount: number
  previousNewOrdersCount: number
  pendingOrderCount: number
  bookCount: number
  customerCount: number
  newCustomersCount: number
  previousNewCustomersCount: number
  categoryCount: number
  stockSummary: { total: number; active: number; lowStock: number; outOfStock: number }
  period: '7d' | '30d' | 'year'
  series: Array<{ date: string; label: string; rangeLabel: string; revenueVnd: number; orderCount: number }>
  lowStockBooks: Array<{ id: string; title: string; author: string; coverUrl: string | null; stock: number; lowStockThreshold: number; category: { id: string; name: string } }>
  recentOrders: Array<{ id: string; orderNumber: string; status: string; totalVnd: number; createdAt: string; recipient: string; user: { fullName: string }; items: Array<{ titleSnapshot: string; quantity: number }> }>
}

export const authApi = {
  login: async (input: { email: string; password: string }) => {
    const response = await apiClient.post('/auth/login', input)
    return envelopeSchema(z.object({ user: userSchema })).parse(response.data).data.user
  },
  me: async (): Promise<AdminUser | null> => {
    if (window.sessionStorage.getItem(ADMIN_TAB_SESSION_KEY) !== 'active') {
      return null
    }
    try {
      const response = await apiClient.get('/users/me')
      return envelopeSchema(z.object({ user: userSchema })).parse(response.data).data.user
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) return null
      throw error
    }
  },
  logout: async () => {
    try { return await apiClient.post('/auth/logout') }
    finally { notifySessionEnded() }
  },
}

export const adminApi = {
  dashboard: async (period: Dashboard['period'] = '7d') => {
    const response = await apiClient.get(`/admin/dashboard?period=${period}`)
    return envelopeSchema(z.object({
      monthlyRevenueVnd: z.number(), lowStockThreshold: z.number(), shippingFeeVnd: z.number(), freeShippingThresholdVnd: z.number(), previousMonthRevenueVnd: z.number(), newOrdersCount: z.number(), previousNewOrdersCount: z.number(), pendingOrderCount: z.number(), bookCount: z.number(), customerCount: z.number(),
      newCustomersCount: z.number(), previousNewCustomersCount: z.number(), categoryCount: z.number(),
      stockSummary: z.object({ total: z.number(), active: z.number(), lowStock: z.number(), outOfStock: z.number() }),
      period: z.enum(['7d', '30d', 'year']), series: z.array(z.object({ date: z.string(), label: z.string(), rangeLabel: z.string(), revenueVnd: z.number(), orderCount: z.number() })),
      lowStockBooks: z.array(z.object({ id: z.string(), title: z.string(), author: z.string(), coverUrl: z.string().nullable(), stock: z.number(), lowStockThreshold: z.number(), category: z.object({ id: z.string(), name: z.string() }) })),
      recentOrders: z.array(z.object({ id: z.string(), orderNumber: z.string(), status: z.string(), totalVnd: z.number(), createdAt: z.string(), recipient: z.string(), user: z.object({ fullName: z.string() }), items: z.array(z.object({ titleSnapshot: z.string(), quantity: z.number() })) })),
    })).parse(response.data).data
  },
  books: async (params: { q?: string; categoryId?: string; stockStatus?: string; sort?: string; page?: number; limit?: number } = {}) => (await apiClient.get<ApiEnvelope<{ items: AdminBook[]; pagination: { page: number; limit: number; total: number; pages: number } }>>('/admin/books', { params })).data.data,
  book: async (id: string) => (await apiClient.get<ApiEnvelope<{ book: AdminBook }>>(`/admin/books/${id}`)).data.data.book,
  createBook: async (input: AdminBookInput) => (await apiClient.post<ApiEnvelope<{ book: AdminBook }>>('/admin/books', input)).data.data.book,
  updateBook: async (id: string, input: AdminBookInput) => (await apiClient.put<ApiEnvelope<{ book: AdminBook }>>(`/admin/books/${id}`, input)).data.data.book,
  deleteBook: (id: string) => apiClient.delete(`/admin/books/${id}`),
  setStock: async (id: string, stock: number) => (await apiClient.patch<ApiEnvelope<{ book: AdminBook }>>(`/admin/books/${id}/stock`, { stock })).data.data.book,
  categories: async () => (await apiClient.get<ApiEnvelope<{ items: AdminCategory[] }>>('/admin/categories')).data.data.items,
  createCategory: async (input: Pick<AdminCategory, 'name' | 'slug' | 'summary' | 'description' | 'active' | 'sortOrder' | 'showInMenu'>) => (await apiClient.post<ApiEnvelope<{ category: AdminCategoryRecord }>>('/admin/categories', input)).data.data.category,
  updateCategory: async (id: string, input: Partial<Pick<AdminCategory, 'name' | 'slug' | 'summary' | 'description' | 'active' | 'sortOrder' | 'showInMenu'>>) => (await apiClient.put<ApiEnvelope<{ category: AdminCategoryRecord }>>(`/admin/categories/${id}`, input)).data.data.category,
  deleteCategory: async (id: string) => (await apiClient.delete<ApiEnvelope<{ deleted?: boolean; archived?: boolean }>>(`/admin/categories/${id}`)).data.data,
  reorderCategories: async (categoryIds: string[]) => (await apiClient.patch<ApiEnvelope<{ updated: number }>>('/admin/categories/reorder', { categoryIds })).data.data,
  orders: async (params: { q?: string; status?: string; paymentMethod?: string; from?: string; to?: string; page?: number; limit?: number } = {}) => (await apiClient.get<ApiEnvelope<{ items: AdminOrder[]; pagination: { page: number; limit: number; total: number; pages: number }; statusCounts: Partial<Record<OrderStatus, number>>; completedOrdersTotal: number }>>('/admin/orders', { params })).data.data,
  order: async (id: string) => (await apiClient.get<ApiEnvelope<{ order: AdminOrder }>>(`/admin/orders/${id}`)).data.data.order,
  createOrder: async (input: { userId: string; paymentMethod: 'COD' | 'VNPAY'; shippingProvider: 'GHN' | 'LALAMOVE' | 'AHAMOVE'; recipient: string; phone: string; province: string; provinceId: number; district: string; districtId: number; ward: string; wardCode: string; street: string; customerNote?: string; items: Array<{ bookId: string; quantity: number }> }) => (await apiClient.post<ApiEnvelope<{ order: AdminOrder }>>('/admin/orders', input)).data.data.order,
  retryShipment: async (id: string, address: { districtId: number; wardCode: string } ) => (await apiClient.post<ApiEnvelope<{ order: AdminOrder }>>(`/admin/orders/${id}/retry-shipment`, address)).data.data.order,
  syncShipping: async (id: string) => (await apiClient.post<ApiEnvelope<{ order: AdminOrder; provider: string; rawStatus: string; changed: boolean }>>(`/admin/orders/${id}/sync-shipping`)).data.data,
  updateOrderStatus: async (id: string, status: OrderStatus, manualTrackingCode?: string) => (await apiClient.patch<ApiEnvelope<{ order: AdminOrder }>>(`/admin/orders/${id}/status`, { status, ...(manualTrackingCode ? { manualTrackingCode } : {}) })).data.data.order,
  cancelOrder: async (id: string, reason: string) => (await apiClient.patch<ApiEnvelope<{ order: AdminOrder }>>(`/admin/orders/${id}/status`, { status: 'CANCELLED', reason })).data.data.order,
  shippingQuote: async (input: { recipient?: string; phone?: string; province: string; provinceId: number; district: string; districtId: number; ward: string; wardCode: string; street: string; subtotalVnd: number; quantity: number }) => (await apiClient.get<ApiEnvelope<{ shippingOptions: Array<{ provider: 'GHN' | 'LALAMOVE' | 'AHAMOVE'; providerLabel: string; serviceLabel: string; weight: number; originalFee: number; shippingFee: number; isFreeShipping: boolean; estimatedDeliveryDate: string | null; isFallback: boolean }> }>>('/shipping/quote', { params: input })).data.data.shippingOptions,
  provinces: async () => (await apiClient.get<ApiEnvelope<{ items: Array<{ ProvinceID?: number; ProvinceName?: string; NameExtension?: string[] }>; source: 'ghn' | 'fallback' }>>('/shipping/locations/provinces')).data.data,
  districts: async (provinceId: number) => (await apiClient.get<ApiEnvelope<{ items: Array<{ DistrictID?: number; DistrictName?: string; NameExtension?: string[] }>; source: 'ghn' | 'fallback' }>>('/shipping/locations/districts', { params: { provinceId } })).data.data,
  wards: async (districtId: number) => (await apiClient.get<ApiEnvelope<{ items: Array<{ WardCode?: string; WardName?: string; NameExtension?: string[] }>; source: 'ghn' | 'fallback' }>>('/shipping/locations/wards', { params: { districtId } })).data.data,
  addOrderNote: async (id: string, content: string) => (await apiClient.post<ApiEnvelope<{ note: AdminOrder['notes'][number] }>>(`/admin/orders/${id}/notes`, { content })).data.data.note,
  customers: async (params: { q?: string; segment?: 'loyal' | 'new' | 'potential' | 'blocked'; sort?: 'spending_desc' | 'orders_desc' | 'books_desc' | 'newest'; page?: number; limit?: number } = {}) => (await apiClient.get<ApiEnvelope<{ items: AdminCustomer[]; pagination: { page: number; limit: number; total: number; pages: number }; summary: CustomerSummary }>>('/admin/customers', { params })).data.data,
  customer: async (id: string) => (await apiClient.get<ApiEnvelope<{ customer: AdminCustomer; orders: AdminOrder[] }>>(`/admin/customers/${id}`)).data.data,
  createCustomer: async (input: { fullName: string; email: string; phone: string | null; password: string }) => (await apiClient.post<ApiEnvelope<{ user: Pick<AdminCustomer, 'id' | 'fullName' | 'email' | 'phone' | 'isActive' | 'createdAt'> }>>('/admin/customers', input)).data.data.user,
  updateCustomer: async (id: string, input: { fullName: string; phone: string | null }) => (await apiClient.put<ApiEnvelope<{ user: Pick<AdminCustomer, 'id' | 'fullName' | 'email' | 'phone' | 'isActive'> }>>(`/admin/customers/${id}`, input)).data.data.user,
  setCustomerStatus: async (id: string, isActive: boolean) => (await apiClient.patch<ApiEnvelope<{ user: Pick<AdminCustomer, 'id' | 'fullName' | 'email' | 'isActive'> }>>(`/admin/customers/${id}/status`, { isActive })).data.data.user,
  editorial: async () => (await apiClient.get<ApiEnvelope<{ items: EditorialPost[] }>>('/admin/editorial')).data.data.items,
  createEditorial: async (input: Omit<EditorialPost, 'id' | 'createdAt' | 'updatedAt'>) => (await apiClient.post<ApiEnvelope<{ post: EditorialPost }>>('/admin/editorial', input)).data.data.post,
  updateEditorial: async (id: string, input: Partial<Omit<EditorialPost, 'id' | 'createdAt' | 'updatedAt'>>) => (await apiClient.put<ApiEnvelope<{ post: EditorialPost }>>(`/admin/editorial/${id}`, input)).data.data.post,
  deleteEditorial: async (id: string) => apiClient.delete(`/admin/editorial/${id}`),
  settings: async (): Promise<Record<string, unknown> & { notifications: Record<string, unknown>; emailConfig: { configured: boolean; user?: string; from: string } }> => {
    const data = (await apiClient.get<ApiEnvelope<{ settings: Record<string, unknown>; emailConfig: { configured: boolean; user?: string; from: string } }>>('/admin/settings')).data.data
    return { ...data.settings, notifications: data.settings.notifications as Record<string, unknown>, emailConfig: data.emailConfig }
  },
  saveSettings: async (settings: Record<string, unknown>) => (await apiClient.put<ApiEnvelope<{ settings: Record<string, unknown> }>>('/admin/settings', { settings })).data.data.settings,
  sendTestEmail: async (toEmail: string) => (await apiClient.post<ApiEnvelope<{ sent: boolean }>>('/admin/settings/test-email', { toEmail })).data.data,
  changeAdminPassword: async (input: { currentPassword: string; newPassword: string }) => apiClient.put('/admin/settings/password', input),
  uploadCover: async (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return (await apiClient.post<ApiEnvelope<{ coverUrl: string; cloudinaryId: string }>>('/uploads/book-cover', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data.data
  },
}

export function apiErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string }>(error)) return error.response?.data?.message || 'Không thể kết nối máy chủ. Vui lòng thử lại.'
  return 'Không thể đọc dữ liệu phản hồi từ máy chủ.'
}
