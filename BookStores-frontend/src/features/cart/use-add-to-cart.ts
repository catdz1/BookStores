import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { cartApi } from '../api'
import { useGuestCart } from './cart-store'
import type { Book } from '../../types'

export function useAddToCart() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const addGuest = useGuestCart((state) => state.add)
  const addAccountItem = useMutation({
    mutationFn: async ({ book, quantity }: { book: Book; quantity: number }) => {
      const cart = await queryClient.ensureQueryData({ queryKey: ['cart'], queryFn: cartApi.get })
      const existingQuantity = cart.items.find((item) => item.bookId === book.id)?.quantity ?? 0
      const nextQuantity = Math.min(book.stock, 50, existingQuantity + quantity)
      if (nextQuantity <= existingQuantity) return cart
      return cartApi.setQuantity(book.id, nextQuantity)
    },
    onSuccess: (cart) => queryClient.setQueryData(['cart'], cart),
  })
  return { add: (book: Book, quantity = 1) => user ? addAccountItem.mutate({ book, quantity }) : addGuest(book, quantity), addAsync: async (book: Book, quantity = 1) => { if (user) await addAccountItem.mutateAsync({ book, quantity }); else addGuest(book, quantity) }, isPending: addAccountItem.isPending, isError: addAccountItem.isError }
}
