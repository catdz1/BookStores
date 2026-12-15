import { createHmac, randomUUID } from 'node:crypto'
import { env } from '../config/env.js'

export type ShippingAddress = { recipient: string; phone: string; province: string; district: string; ward: string; street: string }
type LalamoveConfig = { baseUrl: string; apiKey?: string; apiSecret?: string; market: string; timeoutMs?: number }
const HANOI = { lat: '21.028511', lng: '105.804817' }
const DISTRICTS: Record<string, { lat: string; lng: string }> = {
  'ba dinh': { lat: '21.0341', lng: '105.8140' }, 'hoan kiem': { lat: '21.0287', lng: '105.8542' }, 'tay ho': { lat: '21.0715', lng: '105.8180' },
  'long bien': { lat: '21.0468', lng: '105.8825' }, 'cau giay': { lat: '21.0308', lng: '105.7930' }, 'dong da': { lat: '21.0167', lng: '105.8294' },
  'hai ba trung': { lat: '21.0058', lng: '105.8575' }, 'hoang mai': { lat: '20.9824', lng: '105.8631' }, 'thanh xuan': { lat: '20.9940', lng: '105.8110' },
  'ha dong': { lat: '20.9714', lng: '105.7788' }, 'bac tu liem': { lat: '21.0710', lng: '105.7660' }, 'nam tu liem': { lat: '21.0050', lng: '105.7650' },
}
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().replace(/^quan\s+|^q\.?\s*/, '').trim()
const phone84 = (phone: string) => `+84${phone.replace(/\D/g, '').replace(/^0/, '')}`

export function lalamoveSignature(secret: string, timestamp: string, method: string, fullPathWithV3: string, rawBody = '') {
  return createHmac('sha256', secret).update(`${timestamp}\r\n${method.toUpperCase()}\r\n${fullPathWithV3}\r\n\r\n${rawBody}`).digest('hex')
}

export function mapLalamoveStatus(status: string) {
  switch (status.toUpperCase()) {
    case 'ASSIGNING_DRIVER': return 'PROCESSING' as const
    case 'ON_GOING': case 'PICKED_UP': return 'SHIPPED' as const
    case 'COMPLETED': return 'DELIVERED' as const
    case 'CANCELED': case 'CANCELLED': case 'REJECTED': case 'EXPIRED': return 'CANCELLED' as const
    default: return null
  }
}

export class LalamoveService {
  constructor(private readonly config: LalamoveConfig = { baseUrl: env.LALAMOVE_API_BASE_URL, apiKey: env.LALAMOVE_API_KEY, apiSecret: env.LALAMOVE_API_SECRET, market: env.LALAMOVE_MARKET }, private readonly fetcher: typeof fetch = fetch) {}
  get configured() { return Boolean(this.config.apiKey && this.config.apiSecret) }
  private async request<T>(path: string, method: 'GET' | 'POST' | 'DELETE', body?: unknown): Promise<T> {
    if (!this.config.apiKey || !this.config.apiSecret) throw new Error('Lalamove is not configured')
    const rawBody = body === undefined ? '' : JSON.stringify(body)
    const timestamp = String(Date.now())
    const signedPath = `/v3${path.startsWith('/') ? path : `/${path}`}`
    const signature = lalamoveSignature(this.config.apiSecret, timestamp, method, signedPath, rawBody)
    const response = await this.fetcher(`${this.config.baseUrl.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`, {
      method, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Market: this.config.market, 'Request-ID': randomUUID(), Authorization: `hmac ${this.config.apiKey}:${timestamp}:${signature}` },
      ...(body === undefined ? {} : { body: rawBody }), signal: AbortSignal.timeout(this.config.timeoutMs ?? 7000),
    })
    const data = await response.json() as T & { message?: string }
    if (!response.ok) throw new Error(data.message || `Lalamove returned ${response.status}`)
    return data
  }
  private coordinates(address: ShippingAddress) { return DISTRICTS[normalize(address.district)] ?? HANOI }
  async quote(address: ShippingAddress, quantity: number, subtotalVnd: number, freeThreshold: number) {
    let originalFee = Math.min(120_000, 45_000 + Math.max(0, quantity - 1) * 4_000)
    let isFallback = true
    try {
      const location = this.coordinates(address)
      const result = await this.request<{ data?: { quotationId?: string; priceBreakdown?: { total?: string; totalPrice?: string }; expiresAt?: string } }>('/quotations', 'POST', { data: { serviceType: 'MOTORCYCLE', language: 'vi_VN', stops: [{ coordinates: HANOI, address: 'Hiệu Sách Văn Chương, Hà Nội' }, { coordinates: location, address: [address.street, address.ward, address.district, address.province].filter(Boolean).join(', ') }] } })
      const amount = Number(result.data?.priceBreakdown?.total ?? result.data?.priceBreakdown?.totalPrice)
      if (Number.isFinite(amount) && amount >= 0) { originalFee = Math.round(amount); isFallback = false }
    } catch (error) { if (this.config.apiKey) console.warn('[Lalamove fallback] Quote unavailable.', error) }
    const isFreeShipping = subtotalVnd >= freeThreshold
    return { provider: 'LALAMOVE' as const, providerLabel: 'Lalamove', serviceLabel: 'Giao hỏa tốc nội thành · khoảng 2 giờ', originalFee, shippingFee: isFreeShipping ? 0 : originalFee, isFreeShipping, estimatedDeliveryDate: new Date(Date.now() + 2 * 60 * 60_000).toISOString(), isFallback, weight: Math.max(350, quantity * 350) }
  }
  async create(input: { orderId: string; address: ShippingAddress; codAmount: number }) {
    if (!this.configured) return { trackingCode: `LLM${Date.now()}${randomUUID().replace(/\D/g, '').slice(0, 6)}`, trackingUrl: null }
    try {
      const location = this.coordinates(input.address)
      const quote = await this.request<{ data?: { quotationId?: string } }>('/quotations', 'POST', { data: { serviceType: 'MOTORCYCLE', language: 'vi_VN', stops: [{ coordinates: HANOI, address: 'Hiệu Sách Văn Chương, Hà Nội' }, { coordinates: location, address: [input.address.street, input.address.ward, input.address.district, input.address.province].filter(Boolean).join(', ') }] } })
      const quotationId = quote.data?.quotationId
      if (!quotationId) throw new Error('Lalamove did not return quotationId')
      const result = await this.request<{ data?: { orderId?: string; shareLink?: string } }>('/orders', 'POST', { data: { quotationId, sender: { name: 'Hiệu Sách Văn Chương', phone: '+84900000000' }, recipients: [{ name: input.address.recipient, phone: phone84(input.address.phone), remarks: input.orderId }] } })
      if (!result.data?.orderId) throw new Error('Lalamove did not return orderId')
      return { trackingCode: result.data.orderId, trackingUrl: result.data.shareLink ?? null }
    } catch (error) { console.error('[Lalamove] Shipment creation failed; using fallback reference.', error); return { trackingCode: `LLM${Date.now()}${randomUUID().replace(/\D/g, '').slice(0, 6)}`, trackingUrl: null } }
  }
  async detail(orderId: string) { return this.request<{ data?: { status?: string } }>(`/orders/${encodeURIComponent(orderId)}`, 'GET') }
  async cancel(orderId: string) { await this.request(`/orders/${encodeURIComponent(orderId)}`, 'DELETE') }
}
export const lalamoveService = new LalamoveService()
