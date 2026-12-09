import axios, { type InternalAxiosRequestConfig } from 'axios'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-Client-App': 'storefront' },
})

const STOREFRONT_TAB_SESSION_KEY = 'storefront_tab_session'
type RetriableRequest = InternalAxiosRequestConfig & { authRefreshRetried?: boolean }
let refreshInFlight: Promise<void> | undefined

function notifySessionEnded() {
  window.sessionStorage.removeItem(STOREFRONT_TAB_SESSION_KEY)
  window.dispatchEvent(new Event('storefront-auth-expired'))
}

apiClient.interceptors.response.use((response) => response, async (error: unknown) => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) return Promise.reject(error)
  const request = error.config as RetriableRequest
  const path = request.url ?? ''
  if (/\/auth\/(login|register|google|refresh|logout|password-reset)$/.test(path) || request.authRefreshRetried) return Promise.reject(error)

  if (window.sessionStorage.getItem(STOREFRONT_TAB_SESSION_KEY) !== 'active') {
    notifySessionEnded()
    return Promise.reject(error)
  }

  request.authRefreshRetried = true
  try {
    refreshInFlight ??= apiClient.post('/auth/refresh').then(() => undefined).finally(() => { refreshInFlight = undefined })
    await refreshInFlight
    return await apiClient.request(request)
  } catch (refreshError) {
    try { await apiClient.post('/auth/logout') } catch { /* clear local state even if the API is unavailable */ }
    notifySessionEnded()
    return Promise.reject(refreshError)
  }
})

export function getApiErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.') {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback
  }
  return fallback
}
