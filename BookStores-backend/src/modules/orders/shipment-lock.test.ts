import assert from 'node:assert/strict'
import test from 'node:test'
import { claimShipmentCreation } from './shipment-lock.js'

test('database shipment claim allows one worker and rejects a concurrent worker already seeing PENDING', async () => {
  let status = 'NOT_CREATED'
  const updateMany = async (args: { where: { id: string; trackingCode: null; status: { not: string }; shipmentStatus: { in: string[] } }; data: { shipmentStatus: string; shipmentError: null } }) => {
    assert.deepEqual(args.where.shipmentStatus.in, ['NOT_CREATED', 'FAILED'])
    assert.equal(args.data.shipmentStatus, 'PENDING')
    if (args.where.id !== 'order-1' || args.where.trackingCode !== null || args.where.status.not !== 'CANCELLED' || !args.where.shipmentStatus.in.includes(status)) return { count: 0 }
    status = args.data.shipmentStatus
    return { count: 1 }
  }
  const [first, second] = await Promise.all([
    claimShipmentCreation('order-1', updateMany),
    claimShipmentCreation('order-1', updateMany),
  ])
  assert.deepEqual([first, second].filter(Boolean), [true])
  assert.equal(status, 'PENDING')
})
