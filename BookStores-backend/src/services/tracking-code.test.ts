import assert from 'node:assert/strict'
import test from 'node:test'
import { initialShipmentFields } from './tracking-code.js'

test('initializes the shipment carrier and tracking code in the order creation data', () => {
  for (const carrier of ['GHTK', 'GHN', 'VTP', 'JNT']) {
    const shipment = initialShipmentFields(carrier)
    assert.equal(shipment.carrierName, carrier)
    assert.match(shipment.trackingCode, new RegExp(`^${carrier}\\d{12}$`))
  }
})
