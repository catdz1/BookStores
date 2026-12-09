import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { rankBestSellers, sortCatalogBooks } from '../../lib/catalog-ranking.js'
import { effectiveBookPrice } from '../../lib/book-pricing.js'
import { buildBookWhere, catalogQuerySchema } from './catalog.schemas.js'

const bestSellerStatuses = ['DELIVERED'] as const

export async function addReviewMetrics<T extends { id: string }>(books: T[]) {
  if (!books.length) return books.map((book) => ({ ...book, averageRating: 0, reviewCount: 0 }))
  const reviews = await prisma.review.groupBy({
    by: ['bookId'],
    where: { bookId: { in: books.map((book) => book.id) } },
    _avg: { rating: true },
    _count: { _all: true },
  })
  const metrics = new Map(reviews.map((item) => [item.bookId, { averageRating: Math.round((item._avg.rating ?? 0) * 10) / 10, reviewCount: item._count._all }]))
  return books.map((book) => ({ ...book, ...(metrics.get(book.id) ?? { averageRating: 0, reviewCount: 0 }) }))
}

export async function getBestSellers() {
  const [books, sales] = await prisma.$transaction([
    prisma.book.findMany({ where: { active: true }, include: { category: { select: { id: true, name: true, slug: true } } }, orderBy: [{ featured: 'desc' }, { updatedAt: 'desc' }] }),
    prisma.orderItem.groupBy({
      by: ['bookId'],
      where: { bookId: { not: null }, book: { is: { active: true } }, order: { is: { status: { in: [...bestSellerStatuses] } } } },
      orderBy: { bookId: 'asc' },
      _sum: { quantity: true },
    }),
  ])
  const soldCounts = new Map(sales.filter((item) => item.bookId).map((item) => [item.bookId!, item._sum?.quantity ?? 0]))
  const withMetrics = await addReviewMetrics(books)
  return rankBestSellers(withMetrics.map((book) => ({ ...book, soldCount: soldCounts.get(book.id) ?? 0 })), 8)
}

export function slugify(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export async function listBooks(params: URLSearchParams) {
  const query = catalogQuerySchema.parse(Object.fromEntries(params.entries()))
  const page = query.page ?? 1
  const limit = query.limit ?? 12
  const where: Prisma.BookWhereInput = buildBookWhere(query)
  const dynamicSort = query.minRating != null || query.minPrice != null || query.maxPrice != null || query.sort === 'price_asc' || query.sort === 'price_desc' || query.sort === 'rating_desc' || query.sort === 'bestselling'

  if (!dynamicSort) {
    const orderBy: Prisma.BookOrderByWithRelationInput = query.sort === 'price_asc' ? { priceVnd: 'asc' } : query.sort === 'price_desc' ? { priceVnd: 'desc' } : query.sort === 'title_asc' ? { title: 'asc' } : { createdAt: 'desc' }
    const [books, total] = await prisma.$transaction([
      prisma.book.findMany({ where, include: { category: { select: { id: true, name: true, slug: true } } }, orderBy, skip: (page - 1) * limit, take: limit }),
      prisma.book.count({ where }),
    ])
    const items = await addReviewMetrics(books)
    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
  }

  const books = await prisma.book.findMany({ where, include: { category: { select: { id: true, name: true, slug: true } } } })
  const priceFiltered = books.filter((book) => {
    const price = effectiveBookPrice(book)
    return (query.minPrice == null || price >= query.minPrice) && (query.maxPrice == null || price <= query.maxPrice)
  })
  const withRatings = await addReviewMetrics(priceFiltered)
  let candidates = withRatings
  if (query.minRating != null) candidates = candidates.filter((book) => book.averageRating >= query.minRating!)
  if (query.sort === 'bestselling' && candidates.length) {
    const sales = await prisma.orderItem.groupBy({
      by: ['bookId'],
      where: { bookId: { in: candidates.map((book) => book.id) }, order: { is: { status: { in: [...bestSellerStatuses] } } } },
      _sum: { quantity: true },
    })
    const soldCounts = new Map(sales.filter((item) => item.bookId).map((item) => [item.bookId!, item._sum.quantity ?? 0]))
    candidates = candidates.map((book) => ({ ...book, soldCount: soldCounts.get(book.id) ?? 0 }))
  }
  const sorted = sortCatalogBooks(candidates, query.sort)
  const total = sorted.length
  const items = sorted.slice((page - 1) * limit, page * limit)
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

export async function getBookBySlug(slug: string) {
  const book = await prisma.book.findFirst({ where: { slug, active: true }, include: { category: { select: { id: true, name: true, slug: true } } } })
  if (!book) throw new HttpError(404, 'Không tìm thấy sách.', 'BOOK_NOT_FOUND')
  const related = await prisma.book.findMany({ where: { active: true, categoryId: book.categoryId, id: { not: book.id } }, include: { category: { select: { id: true, name: true, slug: true } } }, take: 4, orderBy: { featured: 'desc' } })
  const [itemWithMetrics, relatedWithMetrics] = await Promise.all([addReviewMetrics([book]), addReviewMetrics(related)])
  return { ...itemWithMetrics[0]!, related: relatedWithMetrics }
}
