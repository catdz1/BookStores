import assert from 'node:assert/strict'
import test from 'node:test'
import { AhamoveService, mapAhamoveStatus } from './ahamove.service.js'

const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
const address = { recipient: 'Lan Nguyen', phone: '0912345678', province: 'Hà Nội', district: 'Ba Đình', ward: 'Điện Biên', street: '10 Điện Biên Phủ' }

test('AhaMove caches auth token and estimates a Hanoi motorcycle delivery', async () => {
  const calls: Array<{ url: string; headers: Headers; body?: Record<string, unknown> }> = []
  const service = new AhamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', shopMobile: '0900000000' }, async (input, init) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined
    calls.push({ url, headers: new Headers(init?.headers), body })
    if (url.endsWith('/accounts/token')) return response({ token: 'access-1', expires_in: 3600 })
    return response([{ service_id: 'HAN-BIKE', data: { total_fee: 31_000, duration: 7200 } }])
  })
  const quote = await service.quote(address, 2, 120_000, 500_000)
  assert.equal(quote.originalFee, 31_000)
  assert.equal(quote.isFallback, false)
  assert.equal(calls.filter((call) => call.url.endsWith('/accounts/token')).length, 1)
  const estimate = calls.find((call) => call.url.endsWith('/orders/estimates'))!
  assert.equal(estimate.headers.get('Authorization'), 'Bearer access-1')
  assert.equal((estimate.body?.services as Array<{ _id: string }>)[0]?._id, 'HAN-BIKE')
  assert.equal((estimate.body?.items as Array<{ num: number }>)[0]?.num, 2)
  assert.equal((estimate.body?.path as Array<{ name: string; mobile: string }>)[1]?.name, 'Lan Nguyen')
})

test('AhaMove creates, reads, cancels and maps an order status', async () => {
  const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = []
  const service = new AhamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', shopMobile: '0900000000' }, async (input, init) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : undefined
    calls.push({ url, method, body })
    if (url.endsWith('/accounts/token')) return response({ token: 'access-2', expires_in: 3600 })
    if (method === 'POST' && url.endsWith('/orders')) return response({ order_id: 'aha-1', shared_link: 'https://track.example/aha-1' })
    if (method === 'GET') return response({ status: 'IN PROCESS' })
    return response({ success: true })
  })
  const shipment = await service.create({ orderId: 'order-1', address, codAmount: 90_000, quantity: 2, subtotalVnd: 90_000 })
  assert.deepEqual(shipment, { trackingCode: 'aha-1', trackingUrl: 'https://track.example/aha-1' })
  const create = calls.find((call) => call.method === 'POST' && call.url.endsWith('/orders'))!
  const stops = create.body?.path as Array<{ cod?: number; item_value?: number; tracking_number?: string }>
  assert.equal(stops[1]?.cod, 90_000)
  assert.equal(stops[1]?.item_value, 90_000)
  assert.equal(stops[1]?.tracking_number, 'order-1')
  assert.equal((create.body?.items as Array<{ num: number }>)[0]?.num, 2)
  assert.equal((await service.detail('aha-1')).status, 'IN PROCESS')
  await service.cancel('aha-1')
  assert.ok(calls.some((call) => call.method === 'DELETE' && call.url.endsWith('/orders/aha-1')))
  assert.equal(mapAhamoveStatus('ASSIGNING'), 'PROCESSING')
  assert.equal(mapAhamoveStatus('IN PROCESS'), 'SHIPPED')
  assert.equal(mapAhamoveStatus('COMPLETED'), 'DELIVERED')
  assert.equal(mapAhamoveStatus('CANCELLED'), 'CANCELLED')
})

test('AhaMove quotes fall back safely but never invents a shipment reference without credentials or after timeout', async () => {
  const service = new AhamoveService({ baseUrl: 'https://sandbox.example/v3' }, async () => { throw new Error('must not call') })
  assert.equal((await service.quote(address, 1, 90_000, 500_000)).isFallback, true)
  await assert.rejects(service.create({ orderId: 'order-1', address, codAmount: 0, quantity: 1, subtotalVnd: 90_000 }), /credentials are not configured/)
  const timedOut = new AhamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', shopMobile: '0900000000' }, async () => { throw new Error('timeout') })
  assert.equal((await timedOut.quote(address, 1, 90_000, 500_000)).isFallback, true)
  await assert.rejects(timedOut.create({ orderId: 'order-1', address, codAmount: 0, quantity: 1, subtotalVnd: 90_000 }), /timeout/)
})

test("AhaMove HTTP 500 errors reject shipment creation without returning a fake code", async () => {
  const service = new AhamoveService({ baseUrl: "https://sandbox.example/v3", apiKey: "key", shopMobile: "0900000000" }, async () => response({ message: "provider failure" }, 500))
  await assert.rejects(service.create({ orderId: "order-1", address, codAmount: 0, quantity: 1, subtotalVnd: 90_000 }), /provider failure/)
})
