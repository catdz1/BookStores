import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { User } from '../../types'
import { authApi, cartApi } from '../api'
import { useGuestCart } from '../cart/cart-store'

type AuthContextValue = { user: User | null; isLoading: boolean; logout: () => Promise<void>; refresh: () => Promise<void> }
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const guestItems = useGuestCart((state) => state.items)
  const clearGuestCart = useGuestCart((state) => state.clear)
  const query = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, retry: false, staleTime: 60_000 })
  const userId = query.data?.id

  useEffect(() => {
    const onSessionEnded = () => {
      queryClient.setQueryData(['auth', 'me'], null)
      queryClient.removeQueries({ predicate: (entry) => ['cart', 'orders', 'wishlist'].includes(String(entry.queryKey[0])) })
    }
    window.addEventListener('storefront-auth-expired', onSessionEnded)
    return () => window.removeEventListener('storefront-auth-expired', onSessionEnded)
  }, [queryClient])

  useEffect(() => {
    if (!query.data || Object.keys(guestItems).length === 0) return
    void cartApi.sync(Object.values(guestItems).map(({ book, quantity }) => ({ bookId: book.id, quantity })))
      .then((cart) => { clearGuestCart(); queryClient.setQueryData(['cart'], cart) })
      .catch(() => undefined)
  }, [query.data, userId, guestItems, clearGuestCart, queryClient])

  const value = useMemo<AuthContextValue>(() => ({
    user: query.data ?? null,
    isLoading: query.isLoading,
    refresh: async () => { await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }) },
    logout: async () => {
      try { await authApi.logout() } finally {
        queryClient.setQueryData(['auth', 'me'], null)
        queryClient.removeQueries({ predicate: (entry) => ['cart', 'orders', 'wishlist'].includes(String(entry.queryKey[0])) })
      }
    },
  }), [query.data, query.isLoading, queryClient])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
