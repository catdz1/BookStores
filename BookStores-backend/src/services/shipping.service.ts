import { env } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'
import { prisma } from '../lib/prisma.js'
import { ahamoveService, mapAhamoveStatus } from './ahamove.service.js'
import { ghnShippingService, mapGhnOrderStatus } from './ghn.service.js'
import { lalamoveService, mapLalamoveStatus, type ShippingAddress } from './lalamove.service.js'

export type ShippingProvider = 'GHN' | 'LALAMOVE' | 'AHAMOVE'
export type GhnAddress = { provinceId?: number | null; districtId?: number | null; wardCode?: string | null; province?: string; district?: string; ward?: string; recipient?: string; phone?: string; street?: string }
export type ShippingQuote = { provider: ShippingProvider; providerLabel: string; serviceLabel: string; originalFee: number; shippingFee: number; isFreeShipping: boolean; estimatedDeliveryDate: string | null; isFallback: boolean; weight: number }
export type ShippingOrderRecord = {
  id: string; shippingProvider: string; trackingCode: string | null; recipient: string; phone: string; province: string; district: string; ward: string; street: string
  provinceId: number | null; districtId: number | null; wardCode: string | null; totalVnd: number; subtotalVnd: number; paymentMethod: string; items: Array<{ titleSnapshot: string; quantity: number }>
}
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
// GHN's official province ID for Hanoi is 201. Using both the selected
// province ID and its display name avoids excluding the express options when
// a saved address has a missing or localized name.
const inHanoi = (province: string, provinceId?: number | null) => provinceId === 201 || normalize(province).includes('ha noi')
const shippingAddress = (order: ShippingOrderRecord): ShippingAddress => ({ recipient: order.recipient, phone: order.phone, province: order.province, district: order.district, ward: order.ward, street: order.street })

async function pricingSettings() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const options = setting?.value && typeof setting.value === 'object' && !Array.isArray(setting.value) ? setting.value as Record<string, unknown> : {}
  return {
    freeShippingThresholdVnd: Number.isSafeInteger(options.freeShippingThresholdVnd) ? Number(options.freeShippingThresholdVnd) : env.FREE_SHIPPING_THRESHOLD_VND,
    fallbackFeeVnd: Number.isSafeInteger(options.shippingFeeVnd) ? Number(options.shippingFeeVnd) : env.SHIPPING_FEE_VND,
  }
}

export async function getShippingQuotes(input: GhnAddress & { subtotalVnd: number; quantity: number }): Promise<ShippingQuote[]> {
  const settings = await pricingSettings()
  const ghn = await ghnShippingService.quote({ province: input.province ?? '', provinceId: input.provinceId, districtId: input.districtId, wardCode: input.wardCode, subtotalVnd: input.subtotalVnd, quantity: input.quantity, ...settings })
  const ghnQuote: ShippingQuote = { ...ghn, provider: 'GHN', providerLabel: 'Giao Hàng Nhanh (GHN)', serviceLabel: 'Giao tiêu chuẩn toàn quốc · 1–2 ngày' }
  if (!inHanoi(input.province ?? '', input.provinceId)) return [ghnQuote]
  if (!input.recipient || !input.phone || !input.district || !input.street) {
    const placeholder = (provider: ShippingProvider, label: string, serviceLabel: string, baseFee: number, hours: number): ShippingQuote => {
      const free = input.subtotalVnd >= settings.freeShippingThresholdVnd
      const originalFee = Math.min(baseFee, baseFee + Math.max(0, input.quantity - 1) * 4_000)
      return { provider, providerLabel: label, serviceLabel, originalFee, shippingFee: free ? 0 : originalFee, isFreeShipping: free, estimatedDeliveryDate: new Date(Date.now() + hours * 3_600_000).toISOString(), isFallback: true, weight: Math.max(350, input.quantity * 350) }
    }
    return [ghnQuote, placeholder('LALAMOVE', 'Lalamove', 'Giao hỏa tốc nội thành · khoảng 2 giờ', 45_000, 2), placeholder('AHAMOVE', 'AhaMove', 'Giao siêu tốc nội thành · khoảng 2–4 giờ', 55_000, 3)]
  }
  const address: ShippingAddress = { recipient: input.recipient, phone: input.phone, province: input.province ?? '', district: input.district, ward: input.ward ?? '', street: input.street }
  const [lala, aha] = await Promise.all([
    lalamoveService.quote(address, input.quantity, input.subtotalVnd, settings.freeShippingThresholdVnd),
    ahamoveService.quote(address, input.quantity, input.subtotalVnd, settings.freeShippingThresholdVnd),
  ])
  return [ghnQuote, lala, aha]
}

export async function getShippingQuote(input: GhnAddress & { provider?: ShippingProvider; subtotalVnd: number; quantity: number }) {
  const quotes = await getShippingQuotes(input)
  const provider = input.provider ?? 'GHN'
  const quote = quotes.find((item) => item.provider === provider)
  if (!quote) throw new HttpError(400, 'Đơn vị vận chuyển này chưa phục vụ địa chỉ đã chọn.', 'SHIPPING_PROVIDER_UNAVAILABLE')
  return quote
}

export async function getGhnShippingQuote(input: GhnAddress & { subtotalVnd: number; quantity: number }) {
  return getShippingQuote({ ...input, provider: 'GHN' })
}

export class ShippingService {
  async quote(input: GhnAddress & { provider?: ShippingProvider; subtotalVnd: number; quantity: number }) { return getShippingQuote(input) }
  async quotes(input: GhnAddress & { subtotalVnd: number; quantity: number }) { return getShippingQuotes(input) }
  async create(order: ShippingOrderRecord) {
    if (order.shippingProvider !== 'GHN' && !inHanoi(order.province, order.provinceId ?? undefined)) throw new HttpError(409, 'Lalamove và AhaMove chỉ phục vụ khu vực Hà Nội.', 'SHIPPING_PROVIDER_UNAVAILABLE')
    if (order.shippingProvider === 'GHN') {
      const address = shippingAddress(order)
      const trackingCode = await ghnShippingService.createShipment({ orderId: order.id, toName: address.recipient, phone: address.phone, address: [address.street, address.ward, address.district, address.province].filter(Boolean).join(', '), districtId: order.districtId ?? undefined, wardCode: order.wardCode ?? undefined, codAmount: order.paymentMethod === 'COD' ? order.totalVnd : 0, content: order.items.map((item) => `${item.titleSnapshot} x${item.quantity}`).join(', '), quantity: order.items.reduce((n, item) => n + item.quantity, 0), orderValue: order.totalVnd })
      if (!trackingCode) throw new Error('GHN did not return a real tracking code')
      return { trackingCode, trackingUrl: null }
    }
    if (order.shippingProvider === 'LALAMOVE') return lalamoveService.create({ orderId: order.id, address: shippingAddress(order), codAmount: order.paymentMethod === 'COD' ? order.totalVnd : 0 })
    if (order.shippingProvider === 'AHAMOVE') return ahamoveService.create({ orderId: order.id, address: shippingAddress(order), codAmount: order.paymentMethod === 'COD' ? order.totalVnd : 0, quantity: order.items.reduce((n, item) => n + item.quantity, 0), subtotalVnd: order.subtotalVnd })
    throw new HttpError(400, 'Đơn vị vận chuyển không được hỗ trợ.', 'UNSUPPORTED_SHIPPING_PROVIDER')
  }
  async cancel(provider: string, trackingCode: string | null) {
    if (!trackingCode || /^(LLM|AHA)\d/.test(trackingCode)) return
    try {
      if (provider === 'GHN') await ghnShippingService.cancelShipment(trackingCode)
      else if (provider === 'LALAMOVE') await lalamoveService.cancel(trackingCode)
      else if (provider === 'AHAMOVE') await ahamoveService.cancel(trackingCode)
    } catch (error) { console.error(`[${provider}] Could not cancel shipment.`, error) }
  }
  async detail(provider: string, trackingCode: string) {
    if (/^(LLM|AHA)\d/.test(trackingCode)) throw new HttpError(409, 'Đây là mã tham chiếu dự phòng; chưa có vận đơn trên Sandbox.', 'SHIPPING_FALLBACK_REFERENCE')
    if (provider === 'GHN') {
      const response = await ghnShippingService.shipmentDetail(trackingCode)
      return { rawStatus: response.status ?? '', orderStatus: mapGhnOrderStatus(response.status ?? '') }
    }
    if (provider === 'LALAMOVE') {
      const response = await lalamoveService.detail(trackingCode)
      const status = response.data?.status ?? ''
      return { rawStatus: status, orderStatus: mapLalamoveStatus(status) }
    }
    if (provider === 'AHAMOVE') {
      const response = await ahamoveService.detail(trackingCode)
      const status = response.status ?? ''
      return { rawStatus: status, orderStatus: mapAhamoveStatus(status) }
    }
    throw new HttpError(400, 'Đơn vị vận chuyển không được hỗ trợ.', 'UNSUPPORTED_SHIPPING_PROVIDER')
  }
}
export const shippingService = new ShippingService()
