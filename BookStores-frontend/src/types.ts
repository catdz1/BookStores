export type User = { id: string; email: string; fullName: string; phone: string | null; role: 'CUSTOMER' | 'ADMIN'; emailVerifiedAt?: string | null; hasPassword: boolean }
export type Category = { id: string; name: string; slug: string; summary?: string | null; description?: string | null; showInMenu?: boolean; active?: boolean; _count?: { books: number } }
export type Book = {
  id: string; title: string; slug: string; author: string; publisher: string | null; isbn: string | null; description: string
  coverUrl: string | null; priceVnd: number; salePrice?: number | null; compareAtVnd: number | null; stock: number; featured: boolean; active?: boolean; status?: string
  language: string; format: string; publishedYear: number | null
  averageRating: number; reviewCount: number; soldCount?: number
  category: Pick<Category, 'id' | 'name' | 'slug'>
}
export type Review = { id: string; bookId: string; userId: string; rating: number; comment: string; createdAt: string; updatedAt: string; user: { id: string; fullName: string; email?: string } }
export type EditorialPost = { id: string; slug: string; title: string; excerpt: string; content: string; category: string; authorName: string; readTimeMinutes: number; coverImage: string | null; isFeatured: boolean; featuredBookSlugs: string[]; publishedAt: string; mentionedBooks?: Book[] }
export type EditorialList = { featured: EditorialPost | null; items: EditorialPost[]; mentionedBooks: Book[] }
export type EditorialDetail = { post: EditorialPost; mentionedBooks: Book[] }
export type ContactMessage = { id: string; name: string; email: string; subject: string; message: string; status: string; createdAt: string }
export type Address = { id: string; label: string; recipient: string; phone: string; province: string; provinceId: number | null; district: string; districtId: number | null; ward: string; wardCode: string | null; street: string; isDefault: boolean }
export type CartLine = { id: string; bookId: string; quantity: number; book: Book; lineTotalVnd: number; isAvailable?: boolean }
export type Cart = { id?: string; items: CartLine[]; subtotalVnd: number; itemCount: number }
export type OrderItem = { id: string; titleSnapshot: string; authorSnapshot: string; coverSnapshot: string | null; priceVnd: number; quantity: number }
export type Order = {
  id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: 'COD' | 'VNPAY'
  subtotalVnd: number; discountVnd: number; shippingVnd: number; totalVnd: number
  recipient: string; phone: string; province: string; provinceId: number | null; district: string; districtId: number | null; ward: string; wardCode: string | null; street: string
  customerNote: string | null; createdAt: string; shippingProvider?: 'GHN' | 'LALAMOVE' | 'AHAMOVE'; shippingTrackingUrl?: string | null; carrierName: string | null; trackingCode: string | null; items: OrderItem[]
  payment: { checkoutUrl: string | null; qrCode: string | null; expiresAt: string | null } | null
}
export type ApiEnvelope<T> = { success: boolean; data: T; message?: string }
export type PageResult<T> = { items: T[]; pagination: { page: number; limit: number; total: number; pages: number } }

export const money = (amount: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount)

export const effectiveBookPrice = (book: Pick<Book, 'priceVnd' | 'salePrice'>) =>
  book.salePrice != null && book.salePrice > 0 && book.salePrice < book.priceVnd ? book.salePrice : book.priceVnd
