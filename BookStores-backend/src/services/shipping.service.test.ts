import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateShippingFee, resolveCarrier, shippingZone } from './shipping.service.js'

test('classifies the five shipping zones from Hanoi', () => {
  for (const [province, expected] of [['TP. Hà Nội', 1], ['Hải Phòng', 2], ['Lào Cai', 3], ['Đà Nẵng', 4], ['TP. Hồ Chí Minh', 5]] as const) assert.equal(shippingZone(province), expected)
})

test('applies per-carrier zone prices and caps every fee at 35,000 VND', () => {
  assert.equal(calculateShippingFee('Hà Nội', 'GHTK', 100_000, 500_000).feeVnd, 15_000)
  assert.equal(calculateShippingFee('Hà Nội', 'JNT', 100_000, 500_000).feeVnd, 16_000)
  assert.equal(calculateShippingFee('Hà Nội', 'VTP', 100_000, 500_000).feeVnd, 17_000)
  assert.equal(calculateShippingFee('Hà Nội', 'GHN', 100_000, 500_000).feeVnd, 18_000)
  assert.equal(calculateShippingFee('Cà Mau', 'GHN', 100_000, 500_000).feeVnd, 35_000)
})

test('resolves system default by destination zone and honors free-shipping threshold', () => {
  assert.equal(resolveCarrier('SYSTEM_DEFAULT', 'Nghệ An'), 'GHTK')
  assert.equal(resolveCarrier('SYSTEM_DEFAULT', 'Đà Nẵng'), 'GHN')
  assert.deepEqual(calculateShippingFee('Hà Nội', 'SYSTEM_DEFAULT', 500_000, 500_000), { feeVnd: 0, isFreeShipping: true, resolvedCarrier: 'GHTK', zone: 1 })
})
