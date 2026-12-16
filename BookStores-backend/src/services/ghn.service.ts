import { env } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

type GhnConfig = { baseUrl: string; token?: string; shopId?: number; timeoutMs?: number }
type GhnEnvelope<T> = { code?: number; message?: string; data?: T }
type GhnShop = { _id?: number; shop_id?: number; id?: number; district_id?: number; districtId?: number; ward_code?: string; wardCode?: string }
type GhnLocation = { ProvinceID?: number; DistrictID?: number; WardCode?: string; ProvinceName?: string; DistrictName?: string; WardName?: string; NameExtension?: string[] }
type ShopOrigin = { shopId: number; fromDistrictId: number; fromWardCode: string }
type GhnLocationResponse = { items: GhnLocation[]; source: 'ghn' | 'fallback' }
// Current province-level names following Viet Nam's 2025 administrative reorganization.
// Name-only fallback intentionally avoids inventing carrier IDs that could create invalid labels.
const FALLBACK_PROVINCES = ['An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Cần Thơ', 'Đà Nẵng', 'Đắk Lắk', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Nội', 'Hà Tĩnh', 'Hải Phòng', 'Huế', 'Hưng Yên', 'Khánh Hòa', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh', 'Thái Nguyên', 'Thanh Hóa', 'TP. Hồ Chí Minh', 'Tuyên Quang', 'Vĩnh Long']
const normalizeProvince = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLocaleLowerCase('en-US')

const cache = new Map<string, { expiresAt: number; value: unknown }>()

export function mapGhnOrderStatus(status: string) {
  const normalized = status.trim().toLocaleLowerCase('en-US')
  if (['ready_to_pick', 'picking', 'picked', 'storing', 'transporting', 'sorting', 'delivering', 'money_collect_picking'].includes(normalized)) return 'SHIPPED' as const
  if (normalized === 'delivered') return 'DELIVERED' as const
  if (normalized === 'cancel') return 'CANCELLED' as const
  return null
}

export class GhnShippingService {
  private shopOriginPromise: Promise<ShopOrigin> | null = null

  constructor(
    private readonly config: GhnConfig = { baseUrl: env.GHN_API_BASE_URL, token: env.GHN_API_TOKEN, shopId: env.GHN_SHOP_ID },
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  get configured() { return Boolean(this.config.token && this.config.shopId) }

  private async request<T>(path: string, method: 'GET' | 'POST', body?: unknown, includeShop = false): Promise<T> {
    if (!this.config.token) throw new HttpError(503, 'Tích hợp GHN chưa được cấu hình API Token.', 'GHN_NOT_CONFIGURED')
    const headers: Record<string, string> = { Token: this.config.token, Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (includeShop && this.config.shopId) headers.ShopId = String(this.config.shopId)
    const response = await this.fetcher(`${this.config.baseUrl.replace(/\/$/, '')}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(this.config.timeoutMs ?? 6000),
    })
    const payload = await response.json() as GhnEnvelope<T>
    if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
      throw new HttpError(502, payload.message || 'GHN Sandbox không thể xử lý yêu cầu.', 'GHN_UPSTREAM_ERROR')
    }
    return payload.data as T
  }

  private async cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const entry = cache.get(key)
    if (entry && entry.expiresAt > Date.now()) return entry.value as T
    const value = await load()
    cache.set(key, { expiresAt: Date.now() + ttlMs, value })
    return value
  }

  async getShopOrigin(): Promise<ShopOrigin> {
    if (!this.config.shopId) throw new HttpError(503, 'Chưa cấu hình GHN_SHOP_ID.', 'GHN_SHOP_NOT_CONFIGURED')
    if (!this.shopOriginPromise) {
      this.shopOriginPromise = this.cached(`ghn:shop:${this.config.shopId}`, 30 * 60_000, async () => {
        const shops = await this.request<GhnShop[] | { shops?: GhnShop[] }>('/v2/shop/all', 'GET')
        const list = Array.isArray(shops) ? shops : shops.shops ?? []
        const shop = list.find((item) => (item.shop_id ?? item._id ?? item.id) === this.config.shopId)
        const district = shop?.district_id ?? shop?.districtId
        const ward = shop?.ward_code ?? shop?.wardCode
        if (!shop || !district || !ward) throw new HttpError(502, 'Không tìm thấy thông tin địa chỉ shop GHN đã cấu hình.', 'GHN_SHOP_NOT_FOUND')
        return { shopId: this.config.shopId!, fromDistrictId: district, fromWardCode: ward }
      }).catch((error) => { this.shopOriginPromise = null; throw error })
    }
    return this.shopOriginPromise
  }

  async provinces(): Promise<GhnLocationResponse> {
    if (!this.config.token) return { items: FALLBACK_PROVINCES.map((ProvinceName) => ({ ProvinceName })), source: 'fallback' }
    try { return { items: await this.cached('ghn:provinces', 6 * 60 * 60_000, () => this.request<GhnLocation[]>('/master-data/province', 'GET')), source: 'ghn' } }
    catch (error) { console.warn('[GHN] Province lookup failed; using address-name fallback.', error); return { items: FALLBACK_PROVINCES.map((ProvinceName) => ({ ProvinceName })), source: 'fallback' } }
  }

  async districts(provinceId: number): Promise<GhnLocationResponse> {
    if (!this.config.token) return { items: [], source: 'fallback' }
    try { return { items: await this.cached(`ghn:districts:${provinceId}`, 6 * 60 * 60_000, () => this.request<GhnLocation[]>('/master-data/district', 'POST', { province_id: provinceId })), source: 'ghn' } }
    catch (error) { console.warn('[GHN] District lookup failed; use manual address names.', error); return { items: [], source: 'fallback' } }
  }

  async wards(districtId: number): Promise<GhnLocationResponse> {
    if (!this.config.token) return { items: [], source: 'fallback' }
    try { return { items: await this.cached(`ghn:wards:${districtId}`, 6 * 60 * 60_000, () => this.request<GhnLocation[]>('/master-data/ward', 'POST', { district_id: districtId })), source: 'ghn' } }
    catch (error) { console.warn('[GHN] Ward lookup failed; use manual address names.', error); return { items: [], source: 'fallback' } }
  }
  async quote(input: { province: string; provinceId?: number | null; districtId?: number | null; wardCode?: string | null; subtotalVnd: number; quantity: number; freeShippingThresholdVnd: number; fallbackFeeVnd?: number }) {
    const weight = Math.max(350, input.quantity * 350)
    let originalFee: number
    let estimatedDeliveryDate: string | null = null
    let isFallback = false
    try {
      if (!this.config.token || !this.config.shopId || !input.districtId || !input.wardCode) throw new Error('GHN quote inputs unavailable')
      const origin = await this.getShopOrigin()
      const destination = { from_district_id: origin.fromDistrictId, from_ward_code: origin.fromWardCode, to_district_id: input.districtId, to_ward_code: input.wardCode, service_type_id: 2, weight }
      const [fee, leadtime] = await Promise.all([
        this.request<{ total?: number; service_fee?: number }>('/v2/shipping-order/fee', 'POST', { ...destination, insurance_value: input.subtotalVnd }, true),
        this.request<{ leadtime?: number }>('/v2/shipping-order/leadtime', 'POST', { ...destination, service_id: 53320 }, true).catch(() => null),
      ])
      originalFee = Number(fee.total ?? fee.service_fee ?? 0)
      if (!Number.isFinite(originalFee) || originalFee < 0) throw new Error('Invalid GHN fee')
      estimatedDeliveryDate = leadtime?.leadtime ? new Date(leadtime.leadtime * 1000).toISOString() : null
    } catch (error) {
      isFallback = true
      const crossRegion = !normalizeProvince(input.province).includes('ha noi')
      originalFee = Math.min(35_000, Math.max(0, input.fallbackFeeVnd ?? 25_000) + (crossRegion ? 5_000 : 0) + Math.max(0, input.quantity - 1) * 2_000)
      if (this.config.token && this.config.shopId) console.warn('[GHN fallback] Quote unavailable; using safe estimate.', error)
    }
    const isFreeShipping = input.subtotalVnd >= input.freeShippingThresholdVnd
    return { carrier: 'GHN', carrierLabel: 'Giao Hàng Nhanh (GHN)', weight, originalFee, shippingFee: isFreeShipping ? 0 : originalFee, isFreeShipping, estimatedDeliveryDate, isFallback }
  }

  async createShipment(input: { orderId: string; toName: string; phone: string; address: string; districtId?: number; wardCode?: string; codAmount: number; content: string; quantity: number; orderValue: number }) {
    if (!this.config.token || !this.config.shopId) throw new HttpError(503, 'Thiếu cấu hình tạo vận đơn GHN.', 'GHN_NOT_CONFIGURED')
    if (!input.districtId || !input.wardCode) throw new HttpError(422, 'Địa chỉ chưa có mã quận và phường GHN hợp lệ.', 'GHN_ADDRESS_CODES_REQUIRED')
    const origin = await this.getShopOrigin()
    const data = await this.request<{ order_code?: string }>('/v2/shipping-order/create', 'POST', {
      payment_type_id: 1, required_note: 'CHOXEMHANGKHONGTHU', from_district_id: origin.fromDistrictId, from_ward_code: origin.fromWardCode,
      to_name: input.toName, to_phone: input.phone, to_address: input.address, to_ward_code: input.wardCode, to_district_id: input.districtId,
      service_type_id: 2, cod_amount: input.codAmount, content: input.content.slice(0, 200), weight: Math.max(350, input.quantity * 350),
      length: 20, width: 15, height: Math.max(2, input.quantity * 2), insurance_value: Math.min(input.orderValue, 5_000_000), client_order_code: input.orderId,
    }, true)
    if (!data.order_code) throw new Error('GHN did not return a real order_code')
    return data.order_code
  }
  async cancelShipment(orderCode: string) {
    if (!this.config.token || !this.config.shopId) return
    await this.request('/v2/switch-status/cancel', 'POST', { order_codes: [orderCode] }, true)
  }

  async shipmentDetail(orderCode: string) {
    return this.request<{ status?: string; order_code?: string }>('/v2/shipping-order/detail', 'POST', { order_code: orderCode }, true)
  }
}

export const ghnShippingService = new GhnShippingService()
