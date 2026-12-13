export const SHIPPING_CARRIERS = ['GHTK', 'JNT', 'VTP', 'GHN'] as const
export type ShippingCarrier = typeof SHIPPING_CARRIERS[number]
export type ShippingSelection = 'SYSTEM_DEFAULT' | ShippingCarrier

const nearby = new Set(['hai phong', 'bac ninh', 'hung yen', 'hai duong', 'vinh phuc', 'quang ninh', 'ha nam', 'nam dinh', 'ninh binh', 'thai binh', 'phu tho', 'bac giang', 'thai nguyen', 'hoa binh'])
const northernHighlands = new Set(['lao cai', 'yen bai', 'son la', 'dien bien', 'lai chau', 'ha giang', 'cao bang', 'bac kan', 'tuyen quang', 'lang son', 'thanh hoa', 'nghe an', 'ha tinh'])
const centralAndHighlands = new Set(['quang binh', 'quang tri', 'thua thien hue', 'hue', 'da nang', 'quang nam', 'quang ngai', 'binh dinh', 'phu yen', 'khanh hoa', 'kon tum', 'gia lai', 'dak lak', 'dak nong', 'lam dong'])

export function normalizeProvince(province: string) {
  return province.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi-VN').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(thanh pho|tp|tinh)\s+/, '')
}

export function shippingZone(province: string): 1 | 2 | 3 | 4 | 5 {
  const normalized = normalizeProvince(province)
  if (normalized === 'ha noi' || normalized === 'hanoi') return 1
  if (nearby.has(normalized)) return 2
  if (northernHighlands.has(normalized)) return 3
  if (centralAndHighlands.has(normalized)) return 4
  return 5
}

export function resolveCarrier(selection: ShippingSelection, province: string): ShippingCarrier {
  if (selection !== 'SYSTEM_DEFAULT') return selection
  return shippingZone(province) <= 3 ? 'GHTK' : 'GHN'
}

export function calculateShippingFee(province: string, selection: ShippingSelection, netSubtotalVnd: number, freeShippingThresholdVnd: number) {
  const zone = shippingZone(province)
  const resolvedCarrier = resolveCarrier(selection, province)
  if (netSubtotalVnd >= freeShippingThresholdVnd) return { feeVnd: 0, isFreeShipping: true, resolvedCarrier, zone }
  const zoneBase = [15_000, 20_000, 25_000, 30_000, 35_000][zone - 1]!
  const surcharge = selection === 'SYSTEM_DEFAULT' ? 0 : ({ GHTK: 0, JNT: 1_000, VTP: 2_000, GHN: 3_000 } as const)[selection]
  return { feeVnd: Math.min(zoneBase + surcharge, 35_000), isFreeShipping: false, resolvedCarrier, zone }
}

export const carrierOptions = [
  { value: 'SYSTEM_DEFAULT', label: 'Mặc định theo hệ thống' },
  { value: 'GHTK', label: 'Giao Hàng Tiết Kiệm' },
  { value: 'JNT', label: 'J&T Express' },
  { value: 'VTP', label: 'Viettel Post' },
  { value: 'GHN', label: 'Giao Hàng Nhanh' },
] as const

export const carrierLabel = (carrier: string | null | undefined) => ({ GHTK: 'Giao Hàng Tiết Kiệm (GHTK)', JNT: 'J&T Express (JNT)', VTP: 'Viettel Post (VTP)', GHN: 'Giao Hàng Nhanh (GHN)' }[carrier ?? ''] ?? carrier ?? 'Chưa xác định')

export async function getFreeShippingThreshold() {
  const [{ env }, { prisma }] = await Promise.all([import('../config/env.js'), import('../lib/prisma.js')])
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'payment' }, select: { value: true } })
  const options = setting?.value && typeof setting.value === 'object' && !Array.isArray(setting.value) ? setting.value as Record<string, unknown> : {}
  return Number.isSafeInteger(options.freeShippingThresholdVnd) ? Number(options.freeShippingThresholdVnd) : env.FREE_SHIPPING_THRESHOLD_VND
}

export async function getShippingOptions(province: string, subtotalVnd: number) {
  const threshold = await getFreeShippingThreshold()
  return carrierOptions.map(({ value, label }) => {
    const result = calculateShippingFee(province, value, subtotalVnd, threshold)
    return { ...result, value, label, estimatedDays: result.zone === 1 ? '1–2 ngày' : result.zone === 2 ? '2–3 ngày' : result.zone === 3 ? '3–4 ngày' : result.zone === 4 ? '3–5 ngày' : '4–6 ngày' }
  })
}
