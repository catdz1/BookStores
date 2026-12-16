import { createHash } from 'node:crypto'

type IdempotencyItem = { bookId: string; quantity: number }
type CheckoutPayload = {
  paymentMethod: string
  shippingProvider: string
  recipient: string
  phone: string
  province: string
  provinceId?: number | null
  district: string
  districtId?: number | null
  ward: string
  wardCode?: string | null
  street: string
  promotionCode?: string | null
}

function normalizeText(value: string) {
  return value.trim().replace(/\s+/g, ' ')
}

export function hashCheckoutPayload(payload: CheckoutPayload, items: IdempotencyItem[]) {
  const canonical = {
    items: items.map(({ bookId, quantity }) => ({ bookId, quantity })).sort((a, b) => a.bookId.localeCompare(b.bookId)),
    paymentMethod: payload.paymentMethod,
    shippingProvider: payload.shippingProvider,
    address: {
      recipient: normalizeText(payload.recipient),
      phone: normalizeText(payload.phone),
      province: normalizeText(payload.province),
      provinceId: payload.provinceId ?? null,
      district: normalizeText(payload.district),
      districtId: payload.districtId ?? null,
      ward: normalizeText(payload.ward),
      wardCode: payload.wardCode?.trim() || null,
      street: normalizeText(payload.street),
    },
    couponCode: payload.promotionCode?.trim().replace(/\s+/g, '').toUpperCase() || null,
  }
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex')
}
