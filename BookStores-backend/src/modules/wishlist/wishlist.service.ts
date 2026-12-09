import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { addReviewMetrics } from '../catalog/catalog.service.js'
import { toggleWishlistAction } from './wishlist.schemas.js'

export async function listWishlistForUser(userId: string) {
  const rows = await prisma.wishlist.findMany({
    where: { userId, book: { is: { active: true } } },
    include: { book: { include: { category: { select: { id: true, name: true, slug: true } } } } },
    orderBy: { createdAt: 'desc' },
  })
  const booksWithRatings = await addReviewMetrics(rows.map((row) => row.book))
  const booksById = new Map(booksWithRatings.map((book) => [book.id, book]))
  return rows.map((row) => ({ ...row, book: booksById.get(row.bookId)! }))
}

export async function toggleWishlistForUser(userId: string, bookId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const book = await tx.book.findFirst({ where: { id: bookId, active: true }, include: { category: { select: { id: true, name: true, slug: true } } } })
    if (!book) throw new HttpError(404, 'Không tìm thấy sách.', 'BOOK_NOT_FOUND')
    const existing = await tx.wishlist.findUnique({ where: { userId_bookId: { userId, bookId } } })
    if (toggleWishlistAction(Boolean(existing)) === 'REMOVE') {
      await tx.wishlist.delete({ where: { id: existing!.id } })
      return { added: false as const, bookId }
    }
    const item = await tx.wishlist.create({ data: { userId, bookId }, include: { book: { include: { category: { select: { id: true, name: true, slug: true } } } } } })
    return { added: true as const, item }
  }, { isolationLevel: 'Serializable' })
  if (!result.added) return result
  const [book] = await addReviewMetrics([result.item.book])
  return { added: true as const, item: { ...result.item, book: book! } }
}
