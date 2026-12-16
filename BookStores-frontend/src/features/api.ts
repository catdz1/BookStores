import type { Address, ApiEnvelope, Book, Cart, Category, EditorialDetail, EditorialList, Order, PageResult, Review, User } from '../types'
import { apiClient } from '../lib/api-client'

export const catalogApi = {
  list: async (params: URLSearchParams) => (await apiClient.get<ApiEnvelope<PageResult<Book>>>(`/catalog?${params}`)).data.data,
  featured: async () => (await apiClient.get<ApiEnvelope<{ items: Book[] }>>('/catalog/featured')).data.data.items,
  bestSellers: async () => (await apiClient.get<ApiEnvelope<{ items: Book[] }>>('/catalog/best-sellers')).data.data.items,
  categories: async (menuOnly = false) => (await apiClient.get<ApiEnvelope<{ items: Category[] }>>(`/catalog/categories${menuOnly ? '?menuOnly=true' : ''}`)).data.data.items,
  detail: async (slug: string) => (await apiClient.get<ApiEnvelope<{ book: Book & { related: Book[] } }>>(`/catalog/${slug}`)).data.data.book,
}

export const editorialApi = {
  list: async (category?: string) => (await apiClient.get<ApiEnvelope<EditorialList>>(`/editorial${category ? `?category=${encodeURIComponent(category)}` : ''}`)).data.data,
  detail: async (slug: string) => (await apiClient.get<ApiEnvelope<EditorialDetail>>(`/editorial/${encodeURIComponent(slug)}`)).data.data,
}

export const reviewApi = {
  list: async (bookId: string) => (await apiClient.get<ApiEnvelope<{ items: Review[] }>>(`/reviews/books/${bookId}`)).data.data.items,
  mine: async (bookId: string) => (await apiClient.get<ApiEnvelope<{ review: Review | null; canReview: boolean }>>(`/reviews/mine/${bookId}`)).data.data,
  save: async (bookId: string, input: { rating: number; comment: string }) => (await apiClient.put<ApiEnvelope<{ review: Review }>>(`/reviews/books/${bookId}`, input)).data.data.review,
}

export const contactApi = {
  submit: async (input: { name: string; email: string; subject: string; message: string }) => (await apiClient.post<ApiEnvelope<{ id: string; createdAt: string }>>('/contact', input)).data.data,
}

export const newsletterApi = {
  subscribe: async (email: string) => (await apiClient.post<ApiEnvelope<{ subscribed: boolean; alreadySubscribed?: boolean }>>('/newsletter/subscribe', { email })).data.data,
}

export type PublicStoreSettings = {
  storeName: string
  slogan: string
  hotline: string
  email: string
  address: string
  shippingFee: number
  freeShippingThreshold: number
  codEnabled: boolean
  vnpayEnabled: boolean
  maintenanceMode: boolean
  scheduledMaintenanceAt: string | null
}

export const settingsApi = {
  public: async () => (await apiClient.get<ApiEnvelope<PublicStoreSettings>>('/settings/public')).data.data,
}

export const authApi = {
  login: async (input: { email: string; password: string }) => {
    const user = (await apiClient.post<ApiEnvelope<{ user: User }>>('/auth/login', input)).data.data.user
    window.sessionStorage.setItem('storefront_tab_session', 'active')
    return user
  },
  register: async (input: { fullName: string; email: string; password: string }) => {
    const result = (await apiClient.post<ApiEnvelope<{ user: User; verificationRequired: boolean; verificationEmailSent: boolean; verificationEmailError?: string }>>('/auth/register', input)).data.data
    window.sessionStorage.setItem('storefront_tab_session', 'active')
    return result
  },
  google: async (credential: string) => {
    const user = (await apiClient.post<ApiEnvelope<{ user: User }>>('/auth/google', { credential })).data.data.user
    window.sessionStorage.setItem('storefront_tab_session', 'active')
    return user
  },
  claimGoogle: async (claimToken: string) => {
    const user = (await apiClient.post<ApiEnvelope<{ user: User; claimed: boolean }>>('/auth/google/claim', { claimToken })).data.data.user
    window.sessionStorage.setItem('storefront_tab_session', 'active')
    return user
  },
  verifyEmail: async (token: string) => {
    const response = await apiClient.post('/auth/verify-email', { token })
    window.sessionStorage.removeItem('storefront_tab_session')
    window.dispatchEvent(new Event('storefront-auth-expired'))
    return response
  },
  resendVerification: () => apiClient.post('/auth/resend-verification'),
  logout: async () => {
    window.sessionStorage.removeItem('storefront_tab_session')
    window.dispatchEvent(new Event('storefront-auth-expired'))
    return apiClient.post('/auth/logout')
  },
  me: async () => {
    if (window.sessionStorage.getItem('storefront_tab_session') !== 'active') {
      return null
    }
    return (await apiClient.get<ApiEnvelope<{ user: User & { addresses: Address[] } }>>('/users/me')).data.data.user
  },
  forgotPassword: (email: string) => apiClient.post('/auth/password-reset', { email }),
  resetPassword: (token: string, password: string) => apiClient.put('/auth/password-reset', { token, password }),
  setPassword: async (password: string) => (await apiClient.post<ApiEnvelope<{ user: User }>>('/auth/set-password', { password })).data.data.user,
  changePassword: (input: { currentPassword: string; newPassword: string; confirmPassword: string }) => apiClient.patch('/auth/change-password', input),
}

export const cartApi = {
  get: async () => (await apiClient.get<ApiEnvelope<{ cart: Cart }>>('/cart')).data.data.cart,
  sync: async (items: Array<{ bookId: string; quantity: number }>) => (await apiClient.post<ApiEnvelope<{ cart: Cart }>>('/cart/sync', { items })).data.data.cart,
  setQuantity: async (bookId: string, quantity: number) => (await apiClient.put<ApiEnvelope<{ cart: Cart }>>(`/cart/items/${bookId}`, { quantity })).data.data.cart,
  remove: async (bookId: string) => (await apiClient.delete<ApiEnvelope<{ cart: Cart }>>(`/cart/items/${bookId}`)).data.data.cart,
}

export const wishlistApi = {
  list: async () => (await apiClient.get<ApiEnvelope<{ items: Array<{ id: string; bookId: string; createdAt: string; book: Book }> }>>('/wishlist')).data.data.items,
  toggle: async (bookId: string) => (await apiClient.post<ApiEnvelope<{ added: boolean; bookId: string }>>('/wishlist/toggle', { bookId })).data.data,
}

export const orderApi = {
  quote: async (input: { promotionCode?: string; shippingProvider?: ShippingProvider; recipient?: string; phone?: string; province?: string; provinceId?: number | null; district?: string; districtId?: number | null; ward?: string; wardCode?: string | null; street?: string }) => (await apiClient.post<ApiEnvelope<{ subtotalVnd:number;discountVnd:number;shippingVnd:number;totalVnd:number;promotion:{id:string;code:string}|null;shippingQuote?: ShippingQuote; shippingOptions: ShippingQuote[] }>>('/orders/quote', input)).data.data,
  create: async (input: Record<string, unknown>, idempotencyKey: string) => (await apiClient.post<ApiEnvelope<{ order: Order }>>('/orders', input, { headers: { 'Idempotency-Key': idempotencyKey } })).data.data.order,
  list: async () => (await apiClient.get<ApiEnvelope<{ items: Order[] }>>('/orders')).data.data.items,
  detail: async (id: string) => (await apiClient.get<ApiEnvelope<{ order: Order }>>(`/orders/${id}`)).data.data.order,
  cancel: (id: string) => apiClient.post(`/orders/${id}/cancel`),
}

export type GhnLocation = { ProvinceID?: number; DistrictID?: number; WardCode?: string; ProvinceName?: string; DistrictName?: string; WardName?: string; NameExtension?: string[] }
export type GhnLocationResponse = { items: GhnLocation[]; source: 'ghn' | 'fallback' }
export type ShippingProvider = 'GHN' | 'LALAMOVE' | 'AHAMOVE'
export type ShippingQuote = { provider: ShippingProvider; providerLabel: string; serviceLabel: string; weight: number; originalFee: number; shippingFee: number; isFreeShipping: boolean; estimatedDeliveryDate: string | null; isFallback: boolean }
export type GhnShippingQuote = ShippingQuote
export const shippingApi = {
  provinces: async () => (await apiClient.get<ApiEnvelope<GhnLocationResponse>>('/shipping/locations/provinces')).data.data,
  districts: async (provinceId: number) => (await apiClient.get<ApiEnvelope<GhnLocationResponse>>('/shipping/locations/districts', { params: { provinceId } })).data.data,
  wards: async (districtId: number) => (await apiClient.get<ApiEnvelope<GhnLocationResponse>>('/shipping/locations/wards', { params: { districtId } })).data.data,
  quote: async (input: { recipient?: string; phone?: string; province: string; provinceId?: number; district?: string; districtId?: number; ward?: string; wardCode?: string; street?: string; subtotalVnd: number; quantity: number }) => (await apiClient.get<ApiEnvelope<{ shippingOptions: ShippingQuote[] }>>('/shipping/quote', { params: input })).data.data.shippingOptions,
}

export const paymentApi = {
  vnpayReturn: async (params: URLSearchParams) => (await apiClient.get<ApiEnvelope<{ success: boolean; responseCode: string; message: string; orderId: string | null; orderNumber: string | null; orderStatus?: string; paymentStatus?: string }>>(`/payments/vnpay/return?${params.toString()}`)).data.data,
}

export const addressApi = {
  create: (input: Record<string, unknown>) => apiClient.post('/users/addresses', input),
  update: (id: string, input: Record<string, unknown>) => apiClient.patch(`/users/addresses/${id}`, input),
  remove: (id: string) => apiClient.delete(`/users/addresses/${id}`),
  updateProfile: (input: Record<string, unknown>) => apiClient.patch('/users/me', input),
}
