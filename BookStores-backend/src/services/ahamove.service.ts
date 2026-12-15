import { randomUUID } from 'node:crypto'
import { env } from '../config/env.js'
import type { ShippingAddress } from './lalamove.service.js'

type AhamoveConfig = { baseUrl: string; apiKey?: string; shopMobile?: string; timeoutMs?: number }
type AhamoveStop = { lat: number; lng: number; address: string; name: string; mobile: string; cod?: number; item_value?: number; tracking_number?: string }
const HANOI = { lat: 21.028511, lng: 105.804817 }
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
const phoneDigits = (phone: string) => phone.replace(/\D/g, '').replace(/^84/, '0')

export function mapAhamoveStatus(status: string) {
  switch (status.toUpperCase()) {
    case 'ASSIGNING': case 'ACCEPTED': return 'PROCESSING' as const
    case 'IN PROCESS': case 'IN_PROCESS': return 'SHIPPED' as const
    case 'COMPLETED': return 'DELIVERED' as const
    case 'CANCELLED': case 'CANCELED': return 'CANCELLED' as const
    default: return null
  }
}

export class AhamoveService {
  private tokenCache: { value: string; expiresAt: number } | null = null

  constructor(
    private readonly config: AhamoveConfig = { baseUrl: env.AHAMOVE_API_BASE_URL, apiKey: env.AHAMOVE_API_KEY, shopMobile: env.AHAMOVE_SHOP_MOBILE },
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  get configured() { return Boolean(this.config.apiKey && this.config.shopMobile) }

  private async request<T>(path: string, method: 'GET' | 'POST' | 'DELETE', body?: unknown, token?: string): Promise<T> {
    const response = await this.fetcher(`${this.config.baseUrl.replace(/\/$/, '')}${path}`, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(this.config.timeoutMs ?? 7000),
    })
    const data = await response.json() as T & { message?: string; error_message?: string }
    if (!response.ok) throw new Error(data.message || data.error_message || `AhaMove returned ${response.status}`)
    return data
  }

  private async token() {
    if (!this.configured) throw new Error('AhaMove is not configured')
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now()) return this.tokenCache.value
    const result = await this.request<{ token?: string; expires_in?: number }>('/accounts/token', 'POST', { mobile: this.config.shopMobile, api_key: this.config.apiKey })
    if (!result.token) throw new Error('AhaMove did not return access token')
    this.tokenCache = { value: result.token, expiresAt: Date.now() + Math.max(60, (result.expires_in ?? 3000) - 60) * 1000 }
    return result.token
  }

  private path(address: ShippingAddress, order?: { orderId: string; codAmount: number; itemValue: number }): AhamoveStop[] {
    const district = normalize(address.district)
    const shift = district.includes('tay ho') || district.includes('long bien') ? 0.035 : district.includes('ha dong') || district.includes('hoang mai') ? -0.03 : 0
    return [
      {
        lat: HANOI.lat,
        lng: HANOI.lng,
        address: 'Hiệu Sách Văn Chương, Hà Nội',
        name: 'Hiệu Sách Văn Chương',
        mobile: phoneDigits(this.config.shopMobile ?? '0900000000'),
      },
      {
        lat: HANOI.lat + shift,
        lng: HANOI.lng + (shift ? 0.02 : 0.01),
        address: [address.street, address.ward, address.district, address.province].filter(Boolean).join(', '),
        mobile: phoneDigits(address.phone),
        name: address.recipient,
        ...(order ? { ...(order.codAmount > 0 ? { cod: order.codAmount } : {}), item_value: order.itemValue, tracking_number: order.orderId } : {}),
      },
    ]
  }

  async quote(address: ShippingAddress, quantity: number, subtotalVnd: number, freeThreshold: number) {
    let originalFee = Math.min(150_000, 55_000 + Math.max(0, quantity - 1) * 5_000)
    let isFallback = true
    let estimatedDurationSeconds = 3 * 60 * 60
    try {
      const token = await this.token()
      const result = await this.request<Array<{ service_id?: string; data?: { total_fee?: number; duration?: number } }>>(
        '/orders/estimates',
        'POST',
        {
          order_time: 0,
          path: this.path(address),
          services: [{ _id: 'HAN-BIKE', requests: [] }],
          payment_method: 'CASH',
          items: [{ _id: 'books', name: 'Sách', num: quantity, price: subtotalVnd }],
        },
        token,
      )
      const row = Array.isArray(result) ? result.find((item) => item.service_id === 'HAN-BIKE') ?? result[0] : undefined
      const amount = Number(row?.data?.total_fee)
      if (Number.isFinite(amount) && amount >= 0) { originalFee = amount; isFallback = false }
      const duration = Number(row?.data?.duration)
      if (Number.isFinite(duration) && duration > 0) estimatedDurationSeconds = duration
    } catch (error) {
      if (this.config.apiKey) console.warn('[AhaMove fallback] Quote unavailable.', error)
    }
    const isFreeShipping = subtotalVnd >= freeThreshold
    return {
      provider: 'AHAMOVE' as const,
      providerLabel: 'AhaMove',
      serviceLabel: 'Giao siêu tốc nội thành · khoảng 2–4 giờ',
      originalFee,
      shippingFee: isFreeShipping ? 0 : originalFee,
      isFreeShipping,
      estimatedDeliveryDate: new Date(Date.now() + estimatedDurationSeconds * 1000).toISOString(),
      isFallback,
      weight: Math.max(350, quantity * 350),
    }
  }

  async create(input: { orderId: string; address: ShippingAddress; codAmount: number; quantity: number; subtotalVnd: number }) {
    if (!this.configured) return { trackingCode: `AHA${Date.now()}${randomUUID().replace(/\D/g, '').slice(0, 6)}`, trackingUrl: null }
    try {
      const token = await this.token()
      const result = await this.request<{ order_id?: string; _id?: string; shared_link?: string; order?: { _id?: string } }>(
        '/orders',
        'POST',
        {
          order_time: 0,
          path: this.path(input.address, { orderId: input.orderId, codAmount: input.codAmount, itemValue: input.subtotalVnd }),
          service_id: 'HAN-BIKE',
          requests: [],
          payment_method: 'CASH',
          items: [{ _id: input.orderId, name: 'Đơn sách', num: input.quantity, price: input.subtotalVnd }],
        },
        token,
      )
      const trackingCode = result.order_id ?? result._id ?? result.order?._id
      if (!trackingCode) throw new Error('AhaMove did not return order id')
      return { trackingCode, trackingUrl: result.shared_link ?? null }
    } catch (error) {
      console.error('[AhaMove] Shipment creation failed; using fallback reference.', error)
      return { trackingCode: `AHA${Date.now()}${randomUUID().replace(/\D/g, '').slice(0, 6)}`, trackingUrl: null }
    }
  }

  async detail(orderId: string) { const token = await this.token(); return this.request<{ status?: string }>(`/orders/${encodeURIComponent(orderId)}`, 'GET', undefined, token) }
  async cancel(orderId: string) { const token = await this.token(); await this.request(`/orders/${encodeURIComponent(orderId)}`, 'DELETE', undefined, token) }
}

export const ahamoveService = new AhamoveService()
