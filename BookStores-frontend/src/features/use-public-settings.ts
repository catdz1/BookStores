import { useQuery } from '@tanstack/react-query'
import { settingsApi } from './api'

export function usePublicSettings(options: { alwaysRefresh?: boolean; pollWhileMaintaining?: boolean } = {}) {
  return useQuery({ queryKey: ['settings', 'public'], queryFn: settingsApi.public, staleTime: 10_000, refetchOnWindowFocus: true, refetchOnMount: options.alwaysRefresh ? 'always' : undefined, refetchInterval: options.pollWhileMaintaining ? (query) => query.state.data?.maintenanceMode ? 5_000 : false : false })
}
