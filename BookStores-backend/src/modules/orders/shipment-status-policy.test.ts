import assert from 'node:assert/strict'
import test from 'node:test'
import { HttpError } from '../../lib/http-error.js'
import { assertShipmentReadyForHandoff } from './shipment-status-policy.js'

test('integrated carrier cannot be marked shipped without a created shipment', () => {
  assert.throws(() => assertShipmentReadyForHandoff({ provider: 'GHN', shipmentStatus: 'FAILED', trackingCode: null }), (error) => error instanceof HttpError && error.statusCode === 400 && error.code === 'SHIPMENT_NOT_CREATED')
  assert.throws(() => assertShipmentReadyForHandoff({ provider: 'GHN', shipmentStatus: 'CREATED', trackingCode: null }), (error) => error instanceof HttpError && error.statusCode === 400 && error.code === 'SHIPMENT_NOT_CREATED')
})

test('a created shipment or a valid manual tracking code permits handoff', () => {
  assert.doesNotThrow(() => assertShipmentReadyForHandoff({ provider: 'GHN', shipmentStatus: 'CREATED', trackingCode: 'GHN12345' }))
  assert.doesNotThrow(() => assertShipmentReadyForHandoff({ provider: 'GHN', shipmentStatus: 'FAILED', trackingCode: null, manualTrackingCode: 'MANUAL-123' }))
})

test('invalid manual tracking codes are rejected', () => {
  assert.throws(() => assertShipmentReadyForHandoff({ provider: 'GHN', shipmentStatus: 'FAILED', trackingCode: null, manualTrackingCode: 'x' }), (error) => error instanceof HttpError && error.code === 'INVALID_MANUAL_TRACKING_CODE')
})
