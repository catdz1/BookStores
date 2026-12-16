import assert from 'node:assert/strict'
import test from 'node:test'
import { persistShipmentAttempt } from './shipment-attempt.js'
import { AhamoveService } from '../../services/ahamove.service.js'
import { LalamoveService } from '../../services/lalamove.service.js'

const failedResponse = () => new Response(JSON.stringify({ message: 'provider failure' }), { status: 500, headers: { 'content-type': 'application/json' } })
const address = { recipient: 'Lan Nguyen', phone: '0900000000', province: 'Hà Nội', district: 'Ba Đình', ward: 'Điện Biên', street: 'Số 1' }

test('failed carrier HTTP request leaves no tracking code and does not qualify for handoff email', async () => {
  let failure: string | null = null
  let trackingCode: string | null = null
  let emailSent = false
  const saved = await persistShipmentAttempt({
    create: async () => { throw new Error('HTTP 500: provider unavailable') },
    markCreated: async (shipment) => { trackingCode = shipment.trackingCode; return true },
    markFailed: async (message) => { failure = message },
  })
  if (saved && trackingCode) emailSent = true
  assert.equal(saved, null)
  assert.equal(trackingCode, null)
  assert.equal(failure, 'HTTP 500: provider unavailable')
  assert.equal(emailSent, false)
})

test('synthetic legacy references are rejected as tracking codes', async () => {
  let failure: string | null = null
  const result = await persistShipmentAttempt({
    create: async () => ({ trackingCode: 'LLM123456', trackingUrl: null }),
    markCreated: async () => true,
    markFailed: async (message) => { failure = message },
  })
  assert.equal(result, null)
  assert.match(failure ?? '', /real tracking code/)
})

test('AhaMove and Lalamove HTTP 500 leave shipment failed without a tracking code or handoff email', async () => {
  const providers = [
    () => new AhamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', shopMobile: '0900000000' }, async () => failedResponse())
      .create({ orderId: 'order-1', address, codAmount: 0, quantity: 1, subtotalVnd: 90_000 }),
    () => new LalamoveService({ baseUrl: 'https://sandbox.example/v3', apiKey: 'key', apiSecret: 'secret', market: 'VN' }, async () => failedResponse())
      .create({ orderId: 'order-2', address, codAmount: 0 }),
  ]
  for (const create of providers) {
    let shipmentStatus = 'PENDING'
    let trackingCode: string | null = null
    let shipmentError: string | null = null
    let handoffEmailSent = false
    const result = await persistShipmentAttempt({
      create,
      markCreated: async (shipment) => { shipmentStatus = 'CREATED'; trackingCode = shipment.trackingCode; handoffEmailSent = true; return true },
      markFailed: async (message) => { shipmentStatus = 'FAILED'; shipmentError = message },
    })
    assert.equal(result, null)
    assert.equal(shipmentStatus, 'FAILED')
    assert.equal(trackingCode, null)
    assert.match(shipmentError ?? '', /provider failure/)
    assert.equal(handoffEmailSent, false)
  }
})
