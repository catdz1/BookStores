import { effectiveBookPrice } from './book-pricing.js'

export type BestSellerCandidate = {
  id: string
  soldCount: number
  averageRating: number
  reviewCount: number
  featured: boolean
  updatedAt: Date | string
}

function timeValue(value: Date | string) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime()
}

export function rankBestSellers<T extends BestSellerCandidate>(books: T[], limit = 8): T[] {
  const unique = [...new Map(books.map((book) => [book.id, book])).values()]
  const byId = (a: T, b: T) => a.id.localeCompare(b.id)
  const bySales = (a: T, b: T) => b.soldCount - a.soldCount || b.averageRating - a.averageRating || timeValue(b.updatedAt) - timeValue(a.updatedAt) || byId(a, b)
  const byFallback = (a: T, b: T) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount || Number(b.featured) - Number(a.featured) || timeValue(b.updatedAt) - timeValue(a.updatedAt) || byId(a, b)
  const sold = unique.filter((book) => book.soldCount > 0).sort(bySales)
  const fallback = unique.filter((book) => book.soldCount === 0).sort(byFallback)
  return [...sold, ...fallback].slice(0, Math.max(0, limit))
}

export type CatalogSort = 'newest' | 'price_asc' | 'price_desc' | 'rating_desc' | 'bestselling' | 'title_asc'
type CatalogCandidate = {
  slug: string
  title?: string
  priceVnd: number
  salePrice?: number | null
  averageRating: number
  reviewCount: number
  soldCount?: number
  createdAt: Date | string
}

export function sortCatalogBooks<T extends CatalogCandidate>(books: T[], sort: CatalogSort): T[] {
  const newest = (a: T, b: T) => timeValue(b.createdAt) - timeValue(a.createdAt) || a.slug.localeCompare(b.slug)
  const rating = (a: T, b: T) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount || newest(a, b)
  const comparators: Record<CatalogSort, (a: T, b: T) => number> = {
    newest,
    price_asc: (a, b) => effectiveBookPrice(a) - effectiveBookPrice(b) || newest(a, b),
    price_desc: (a, b) => effectiveBookPrice(b) - effectiveBookPrice(a) || newest(a, b),
    title_asc: (a, b) => (a.title ?? a.slug).localeCompare(b.title ?? b.slug, 'vi') || a.slug.localeCompare(b.slug),
    rating_desc: rating,
    bestselling: (a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0) || rating(a, b),
  }
  return [...books].sort(comparators[sort])
}
