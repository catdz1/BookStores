import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { reviewPurchaseWhere } from './review-eligibility.js'

export async function listBookReviews(bookId: string) {
  const book = await prisma.book.findFirst({ where: { id: bookId, active: true }, select: { id: true } })
  if (!book) throw new HttpError(404, 'Không tìm thấy sách.', 'BOOK_NOT_FOUND')
  return prisma.review.findMany({ where: { bookId }, include: { user: { select: { id: true, fullName: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50 })
}

export async function getMyBookReview(bookId: string, userId: string) {
  const [review, eligibleOrder] = await Promise.all([
    prisma.review.findUnique({ where: { bookId_userId: { bookId, userId } } }),
    prisma.order.findFirst({ where: reviewPurchaseWhere(bookId, userId), select: { id: true } }),
  ])
  return { review, canReview: Boolean(eligibleOrder) }
}

export async function upsertBookReview(bookId: string, userId: string, input: { rating: number; comment: string }) {
  const book = await prisma.book.findFirst({ where: { id: bookId, active: true }, select: { id: true } })
  if (!book) throw new HttpError(404, 'Không tìm thấy sách.', 'BOOK_NOT_FOUND')
  const eligibleOrder = await prisma.order.findFirst({ where: reviewPurchaseWhere(bookId, userId), select: { id: true } })
  if (!eligibleOrder) throw new HttpError(403, 'Bạn chỉ có thể đánh giá sách sau khi đơn hàng đã giao thành công.', 'PURCHASE_REQUIRED')
  return prisma.review.upsert({
    where: { bookId_userId: { bookId, userId } },
    create: { bookId, userId, ...input },
    update: input,
    include: { user: { select: { id: true, fullName: true } } },
  })
}

export async function listAllReviews() {
  return prisma.review.findMany({ include: { user: { select: { id: true, fullName: true, email: true } }, book: { select: { id: true, title: true, slug: true } } }, orderBy: { createdAt: 'desc' }, take: 200 })
}

export async function removeReview(reviewId: string) {
  await prisma.review.delete({ where: { id: reviewId } })
}
