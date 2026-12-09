import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Book } from '../../types'

type GuestCartItem = { book: Book; quantity: number }
type CartState = {
  items: Record<string, GuestCartItem>
  add: (book: Book, quantity?: number) => void
  setQuantity: (bookId: string, quantity: number) => void
  remove: (bookId: string) => void
  clear: () => void
}

export const useGuestCart = create<CartState>()(persist((set) => ({
  items: {},
  add: (book, quantity = 1) => set((state) => {
    const current = state.items[book.id]?.quantity ?? 0
    return { items: { ...state.items, [book.id]: { book, quantity: Math.min(book.stock, 50, current + quantity) } } }
  }),
  setQuantity: (bookId, quantity) => set((state) => {
    const current = state.items[bookId]
    if (!current) return state
    if (quantity <= 0) { const next = { ...state.items }; delete next[bookId]; return { items: next } }
    return { items: { ...state.items, [bookId]: { ...current, quantity: Math.min(current.book.stock, 50, quantity) } } }
  }),
  remove: (bookId) => set((state) => { const next = { ...state.items }; delete next[bookId]; return { items: next } }),
  clear: () => set({ items: {} }),
}), { name: 'bookstores-guest-cart', version: 1 }))
