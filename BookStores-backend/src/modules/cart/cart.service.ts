import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { effectiveBookPrice } from '../../lib/book-pricing.js'
import { shouldRejectCartQuantity } from './cart-policies.js'

export async function getCart(userId: string) {
  let cart = await prisma.cart.findUnique({ where: { userId }, include: { items: { include: { book: { include: { category: true } } }, orderBy: { createdAt: 'desc' } } } })
  if (!cart) cart = await prisma.cart.create({ data: { userId }, include: { items: { include: { book: { include: { category: true } } } } } })
  const items = cart.items.map((item) => {
    const isAvailable = item.book.active && item.book.status !== 'HIDDEN' && item.book.stock > 0
    return { ...item, isAvailable, lineTotalVnd: item.quantity * effectiveBookPrice(item.book) }
  })
  const subtotalVnd = items.reduce((sum, item) => sum + item.lineTotalVnd, 0)
  return { id: cart.id, items, subtotalVnd, itemCount: items.reduce((sum, item) => sum + item.quantity, 0) }
}

export async function syncCart(userId: string, requestedItems: Array<{ bookId: string; quantity: number }>) {
  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.upsert({ where: { userId }, create: { userId }, update: {} })
    for (const requested of requestedItems) {
      const book = await tx.book.findFirst({ where: { id: requested.bookId, active: true }, select: { id: true, stock: true } })
      if (!book) continue
      const quantity = Math.min(requested.quantity, book.stock, 50)
      if (quantity < 1) continue
      await tx.cartItem.upsert({
        where: { cartId_bookId: { cartId: cart.id, bookId: book.id } },
        create: { cartId: cart.id, bookId: book.id, quantity },
        update: { quantity: { increment: quantity } },
      })
      await tx.cartItem.updateMany({ where: { cartId: cart.id, bookId: book.id, quantity: { gt: 50 } }, data: { quantity: 50 } })
    }
  })
  return getCart(userId)
}

export async function setCartItem(userId: string, bookId: string, quantity: number) {
  const cart = await prisma.cart.findUnique({ where: { userId }, select: { id: true } })
  if (!cart) throw new HttpError(404, 'Giỏ hàng không tồn tại.', 'CART_NOT_FOUND')
  const currentItem = await prisma.cartItem.findUnique({ where: { cartId_bookId: { cartId: cart.id, bookId } }, select: { quantity: true } })
  const book = await prisma.book.findFirst({ where: { id: bookId, active: true }, select: { id: true, stock: true } })
  if (!book) throw new HttpError(404, 'Sách không còn được bán.', 'BOOK_NOT_FOUND')
  if (shouldRejectCartQuantity(quantity, currentItem?.quantity ?? 0, book.stock)) throw new HttpError(409, `Chỉ còn ${book.stock} cuốn trong kho.`, 'INSUFFICIENT_STOCK')
  if (quantity === 0) await prisma.cartItem.deleteMany({ where: { cartId: cart.id, bookId } })
  else await prisma.cartItem.upsert({ where: { cartId_bookId: { cartId: cart.id, bookId } }, create: { cartId: cart.id, bookId, quantity }, update: { quantity } })
  return getCart(userId)
}

export async function removeCartItem(userId: string, bookId: string) {
  const cart = await prisma.cart.findUnique({ where: { userId }, select: { id: true } })
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id, bookId } })
  return getCart(userId)
}
