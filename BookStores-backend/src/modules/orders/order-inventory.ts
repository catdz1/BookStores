import { HttpError } from '../../lib/http-error.js'
import { Prisma } from '../../generated/prisma/client.js'

type ReservableItem = { bookId: string | null; quantity: number; titleSnapshot: string }
type RestorableItem = { bookId: string | null; quantity: number }

export async function reserveOrderInventory(tx: Prisma.TransactionClient, items: ReservableItem[]) {
  for (const item of [...items].sort((a, b) => (a.bookId ?? '').localeCompare(b.bookId ?? ''))) {
    if (!item.bookId) throw new HttpError(409, `Sách “${item.titleSnapshot}” không còn trong hệ thống.`, 'BOOK_UNAVAILABLE')
    const book = await tx.book.findUnique({ where: { id: item.bookId }, select: { id: true, title: true, stock: true, active: true, status: true } })
    if (!book || !book.active || book.status !== 'ACTIVE') throw new HttpError(409, `Sách “${book?.title ?? item.titleSnapshot}” không còn được kinh doanh.`, 'BOOK_UNAVAILABLE')
    if (book.stock < item.quantity) throw new HttpError(409, `Sách “${book.title}” không đủ tồn kho (cần ${item.quantity}, còn ${book.stock}).`, 'INSUFFICIENT_STOCK')

    const reserved = await tx.book.updateMany({
      where: { id: book.id, active: true, status: 'ACTIVE', stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity }, ...(book.stock === item.quantity ? { status: 'OUT_OF_STOCK' } : {}) },
    })
    if (reserved.count !== 1) throw new HttpError(409, `Tồn kho của sách “${book.title}” vừa thay đổi. Vui lòng kiểm tra lại giỏ hàng.`, 'INSUFFICIENT_STOCK')
  }
}

export async function restoreOrderInventory(tx: Prisma.TransactionClient, items: RestorableItem[]) {
  for (const item of [...items].sort((a, b) => (a.bookId ?? '').localeCompare(b.bookId ?? ''))) {
    if (!item.bookId) continue
    const book = await tx.book.findUnique({ where: { id: item.bookId }, select: { id: true, active: true, status: true } })
    if (!book) continue
    await tx.book.update({
      where: { id: book.id },
      data: {
        stock: { increment: item.quantity },
        ...(book.active && book.status === 'OUT_OF_STOCK' ? { status: 'ACTIVE' } : {}),
      },
    })
  }
}
