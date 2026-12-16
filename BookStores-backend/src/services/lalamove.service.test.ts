import assert from 'node:assert/strict'
import test from 'node:test'
import { LalamoveService, lalamoveSignature, mapLalamoveStatus } from './lalamove.service.js'

const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
const address = { recipient: 'Lan Nguyen', phone: '0912345678', province: 'Hà Nội', district: 'Hoàn Kiếm', ward: 'Hàng Trống', street: '10 Hàng Trống' }

test('Lalamove signs v3 paths and headers with HMAC-SHA256', async () => {
  let request: RequestInit | undefined
  const service = new LalamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'test-key', apiSecret: 'test-secret', market: 'VN' }, async (_input, init) => { request = init; return response({ data: { priceBreakdown: { total: '42000' } } }) })
  const quote = await service.quote(address, 1, 100_000, 500_000)
  assert.equal(quote.provider, 'LALAMOVE')
  assert.equal(quote.originalFee, 42_000)
  assert.equal(quote.isFallback, false)
  const headers = new Headers(request?.headers)
  assert.match(headers.get('Authorization') ?? '', /^hmac test-key:\d+:[a-f0-9]{64}$/)
  assert.equal(headers.get('Market'), 'VN')
  assert.ok(headers.get('Request-ID'))
  const authorization = headers.get('Authorization')!.split(':')
  assert.equal(authorization[2], lalamoveSignature('test-secret', authorization[1]!, 'POST', '/v3/quotations', String(request?.body)))
})

test('Lalamove obtains a fresh quotation before creating an order and stores returned references', async () => {
  const calls: Array<{ url: string; body?: string }> = []
  const service = new LalamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', apiSecret: 'secret', market: 'VN' }, async (input, init) => {
    const url = String(input); calls.push({ url, body: init?.body as string | undefined })
    return url.endsWith('/quotations') ? response({ data: { quotationId: 'quote-1' } }) : response({ data: { orderId: 'lala-1', shareLink: 'https://track.example/lala-1' } })
  })
  const shipment = await service.create({ orderId: 'order-1', address, codAmount: 150_000 })
  assert.deepEqual(shipment, { trackingCode: 'lala-1', trackingUrl: 'https://track.example/lala-1' })
  assert.equal(calls.length, 2)
  assert.ok(calls[1]?.body?.includes('quote-1'))
})

test('Lalamove maps provider statuses and never invents a shipment reference without credentials or after timeout', async () => {
  assert.equal(mapLalamoveStatus('ASSIGNING_DRIVER'), 'PROCESSING')
  assert.equal(mapLalamoveStatus('PICKED_UP'), 'SHIPPED')
  assert.equal(mapLalamoveStatus('COMPLETED'), 'DELIVERED')
  assert.equal(mapLalamoveStatus('CANCELED'), 'CANCELLED')
  const service = new LalamoveService({ baseUrl: 'https://sandbox.example/v3', market: 'VN' }, async () => { throw new Error('must not call') })
  assert.equal((await service.quote(address, 2, 100_000, 500_000)).isFallback, true)
  await assert.rejects(service.create({ orderId: 'order-1', address, codAmount: 0 }), /credentials are not configured/)
  const timedOut = new LalamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', apiSecret: 'secret', market: 'VN' }, async () => { throw new Error('timeout') })
  assert.equal((await timedOut.quote(address, 1, 100_000, 500_000)).isFallback, true)
  await assert.rejects(timedOut.create({ orderId: 'order-1', address, codAmount: 0 }), /timeout/)
})

test("Lalamove HTTP 500 errors reject shipment creation without returning a fake code", async () => {
  const service = new LalamoveService({ baseUrl: "https://sandbox.example/v3", apiKey: "key", apiSecret: "secret", market: "VN" }, async () => response({ message: "provider failure" }, 500))
  await assert.rejects(service.create({ orderId: "order-1", address, codAmount: 0 }), /provider failure/)
})
