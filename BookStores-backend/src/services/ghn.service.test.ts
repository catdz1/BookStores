import assert from 'node:assert/strict'
import test from 'node:test'
import { GhnShippingService, mapGhnOrderStatus } from './ghn.service.js'

function response(data: unknown) {
  return new Response(JSON.stringify({ code: 200, data }), { status: 200, headers: { 'content-type': 'application/json' } })
}

test('quotes GHN shipping, calculates package weight and returns delivery estimate', async () => {
  const calls: Array<{ url: string; body?: Record<string, unknown>; headers: Headers }> = []
  const service = new GhnShippingService({ baseUrl: 'https://quote.test', token: 'test-token', shopId: 8300 }, async (input, init) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined
    calls.push({ url, body, headers: new Headers(init?.headers) })
    if (url.endsWith('/v2/shop/all')) return response([{ shop_id: 8300, district_id: 1450, ward_code: '20308' }])
    if (url.endsWith('/v2/shipping-order/fee')) return response({ total: 28_000 })
    if (url.endsWith('/v2/shipping-order/leadtime')) return response({ leadtime: 1_800_000_000 })
    throw new Error(`Unexpected URL ${url}`)
  })

  const quote = await service.quote({ province: 'Hà Nội', provinceId: 1, districtId: 1451, wardCode: '20309', subtotalVnd: 200_000, quantity: 3, freeShippingThresholdVnd: 500_000 })
  assert.equal(quote.carrier, 'GHN')
  assert.equal(quote.originalFee, 28_000)
  assert.equal(quote.shippingFee, 28_000)
  assert.equal(quote.weight, 1_050)
  assert.equal(quote.isFallback, false)
  assert.equal(quote.estimatedDeliveryDate, new Date(1_800_000_000_000).toISOString())
  const fee = calls.find((call) => call.url.endsWith('/v2/shipping-order/fee'))!
  assert.equal(fee.body?.service_type_id, 2)
  assert.equal(fee.body?.weight, 1_050)
  assert.equal(fee.body?.to_district_id, 1451)
  assert.equal(fee.headers.get('Token'), 'test-token')
  assert.equal(fee.headers.get('ShopId'), '8300')
})

test('sets shipping fee to zero at the free-shipping threshold while preserving original GHN fee', async () => {
  const service = new GhnShippingService({ baseUrl: 'https://free-shipping.test', token: 'test-token', shopId: 8301 }, async (input) => {
    const url = String(input)
    if (url.endsWith('/v2/shop/all')) return response([{ shop_id: 8301, district_id: 1450, ward_code: '20308' }])
    if (url.endsWith('/v2/shipping-order/fee')) return response({ total: 35_000 })
    if (url.endsWith('/v2/shipping-order/leadtime')) return response({ leadtime: 1_800_000_000 })
    throw new Error(`Unexpected URL ${url}`)
  })
  const quote = await service.quote({ province: 'Hà Nội', districtId: 1, wardCode: 'ward', subtotalVnd: 500_000, quantity: 1, freeShippingThresholdVnd: 500_000 })
  assert.equal(quote.originalFee, 35_000)
  assert.equal(quote.shippingFee, 0)
  assert.equal(quote.isFreeShipping, true)
})

test('creates GHN waybills for COD and prepaid orders and supports cancel/detail requests', async () => {
  const calls: Array<{ url: string; body?: Record<string, unknown> }> = []
  let nextCode = 'GHN-COD-1'
  const service = new GhnShippingService({ baseUrl: 'https://orders.test', token: 'test-token', shopId: 8302 }, async (input, init) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined
    calls.push({ url, body })
    if (url.endsWith('/v2/shop/all')) return response([{ shop_id: 8302, district_id: 1450, ward_code: '20308' }])
    if (url.endsWith('/v2/shipping-order/create')) return response({ order_code: nextCode })
    if (url.endsWith('/v2/switch-status/cancel')) return response(null)
    if (url.endsWith('/v2/shipping-order/detail')) return response({ order_code: 'GHN-COD-1', status: 'delivering' })
    throw new Error(`Unexpected URL ${url}`)
  })
  const order = { orderId: 'order-1', toName: 'Độc giả', phone: '0900000000', address: 'Hà Nội', districtId: 1, wardCode: 'ward', content: 'Sách', quantity: 2, orderValue: 250_000 }
  assert.equal(await service.createShipment({ ...order, codAmount: 250_000 }), 'GHN-COD-1')
  assert.equal(calls.find((call) => call.url.endsWith('/v2/shipping-order/create'))?.body?.payment_type_id, 1)
  nextCode = 'GHN-VNPAY-1'
  assert.equal(await service.createShipment({ ...order, orderId: 'order-2', codAmount: 0 }), 'GHN-VNPAY-1')
  assert.equal(calls.filter((call) => call.url.endsWith('/v2/shipping-order/create'))[1]?.body?.payment_type_id, 1)
  await service.cancelShipment('GHN-COD-1')
  assert.deepEqual(calls.find((call) => call.url.endsWith('/v2/switch-status/cancel'))?.body?.order_codes, ['GHN-COD-1'])
  assert.equal((await service.shipmentDetail('GHN-COD-1')).status, 'delivering')
})

test('uses a safe estimate when credentials are missing or GHN Sandbox times out', async () => {
  let calls = 0
  const noConfig = new GhnShippingService({ baseUrl: 'https://fallback-no-config.test' }, async () => { calls += 1; throw new Error('should not request') })
  const fallback = await noConfig.quote({ province: 'Hà Nội', subtotalVnd: 100_000, quantity: 2, freeShippingThresholdVnd: 500_000, fallbackFeeVnd: 30_000 })
  assert.equal(fallback.isFallback, true)
  assert.equal(fallback.shippingFee, 32_000)
  assert.equal(calls, 0)

  const timeout = new GhnShippingService({ baseUrl: 'https://fallback-timeout.test', token: 'test-token', shopId: 8303 }, async () => { throw new Error('timeout') })
  const timedOut = await timeout.quote({ province: 'Hà Nội', districtId: 1, wardCode: 'ward', subtotalVnd: 100_000, quantity: 1, freeShippingThresholdVnd: 500_000 })
  assert.equal(timedOut.isFallback, true)
  assert.equal(timedOut.shippingFee, 25_000)
})

test('maps GHN transport states to the store order lifecycle', () => {
  assert.equal(mapGhnOrderStatus('picking'), 'SHIPPED')
  assert.equal(mapGhnOrderStatus('delivering'), 'SHIPPED')
  assert.equal(mapGhnOrderStatus('delivered'), 'DELIVERED')
  assert.equal(mapGhnOrderStatus('cancel'), 'CANCELLED')
  assert.equal(mapGhnOrderStatus('delivery_fail'), null)
})


test("serves address-name fallback metadata when GHN credentials are absent", async () => {
  const service = new GhnShippingService({ baseUrl: "https://fallback-address.test" }, async () => { throw new Error("must not request") })
  const provinces = await service.provinces()
  assert.equal(provinces.source, "fallback")
  assert.equal(provinces.items.length, 34)
  assert.ok(provinces.items.some((item) => item.ProvinceName === "Hà Nội"))
  assert.ok(provinces.items.some((item) => item.ProvinceName === "TP. Hồ Chí Minh"))
  assert.deepEqual(await service.districts(1), { items: [], source: "fallback" })
  assert.deepEqual(await service.wards(1), { items: [], source: "fallback" })
})
