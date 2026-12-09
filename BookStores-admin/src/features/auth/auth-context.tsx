import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi, type AdminUser } from '../../lib/api'

type AuthValue = { user: AdminUser | null; isLoading: boolean; refresh: () => Promise<void>; logout: () => Promise<void> }
const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const session = useQuery({ queryKey: ['admin-auth'], queryFn: authApi.me, retry: false, staleTime: 30_000 })

  useEffect(() => {
    const onSessionEnded = () => {
      queryClient.setQueryData(['admin-auth'], null)
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'admin-auth' })
    }
    window.addEventListener('admin-auth-expired', onSessionEnded)
    return () => {
      window.removeEventListener('admin-auth-expired', onSessionEnded)
    }
  }, [queryClient])

  const value = useMemo<AuthValue>(() => ({
    user: session.data ?? null,
    isLoading: session.isLoading,
    refresh: async () => { await queryClient.invalidateQueries({ queryKey: ['admin-auth'] }) },
    logout: async () => {
      try { await authApi.logout() } finally {
        queryClient.setQueryData(['admin-auth'], null)
        queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'admin-auth' })
      }
    },
  }), [session.data, session.isLoading, queryClient])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAdminAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAdminAuth must be used inside AuthProvider')
  return context
}
