import assert from 'node:assert/strict'
import test from 'node:test'
import { claimShipmentCreation } from './shipment-lock.js'

type ClaimTestArgs = Parameters<Parameters<typeof claimShipmentCreation>[1]>[0]

test('database claim allows a worker once and stamps the attempt time', async () => {
  let status = 'NOT_CREATED'
  const now = new Date('2026-12-17T10:00:00Z')
  const updateMany = async (args: ClaimTestArgs) => {
    const where = args.where as unknown as { id: string; trackingCode: null; status: { not: string }; OR?: Array<Record<string, unknown>> }
    const data = args.data as unknown as { shipmentStatus: string; shipmentAttemptedAt: Date; shipmentError: null }
    assert.equal(where.id, 'order-1')
    assert.equal(where.trackingCode, null)
    assert.equal(where.status.not, 'CANCELLED')
    assert.equal(data.shipmentStatus, 'PENDING')
    assert.equal(data.shipmentAttemptedAt.toISOString(), now.toISOString())
    assert.equal(data.shipmentError, null)
    if (status !== 'NOT_CREATED' && status !== 'FAILED') return { count: 0 }
    status = data.shipmentStatus
    return { count: 1 }
  }
  const [first, second] = await Promise.all([
    claimShipmentCreation('order-1', updateMany, now),
    claimShipmentCreation('order-1', updateMany, now),
  ])
  assert.deepEqual([first, second].sort(), [false, true])
})

test('a PENDING shipment older than two minutes can be reclaimed', async () => {
  const now = new Date('2026-12-17T10:03:00Z')
  const staleBefore = new Date(now.getTime() - 120_000)
  let wasReclaimed = false
  const updateMany = async (args: ClaimTestArgs) => {
    const where = args.where as unknown as { OR?: Array<Record<string, unknown>> }
    const data = args.data as unknown as { shipmentAttemptedAt: Date }
    const pendingBranch = where.OR?.find((branch) => branch.shipmentStatus === 'PENDING') as { OR?: Array<{ shipmentAttemptedAt?: { lt?: Date } | null }> } | undefined
    assert.equal(pendingBranch?.OR?.[0]?.shipmentAttemptedAt?.lt?.toISOString(), staleBefore.toISOString())
    wasReclaimed = data.shipmentAttemptedAt.getTime() === now.getTime()
    return { count: wasReclaimed ? 1 : 0 }
  }
  assert.equal(await claimShipmentCreation('order-stale', updateMany, now), true)
  assert.equal(wasReclaimed, true)
})

test('a PENDING shipment with a recent attempt cannot be reclaimed', async () => {
  const now = new Date('2026-12-17T10:01:00Z')
  const updateMany = async (args: ClaimTestArgs) => {
    const where = args.where as unknown as { OR?: Array<Record<string, unknown>> }
    assert.ok(where.OR?.some((branch) => branch.shipmentStatus === 'PENDING'))
    return { count: 0 }
  }
  assert.equal(await claimShipmentCreation('order-recent', updateMany, now), false)
})
