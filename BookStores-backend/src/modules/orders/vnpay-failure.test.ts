import assert from 'node:assert/strict'
import test from 'node:test'
import { applyVnpayFailure, vnpayFailureReason } from './vnpay-failure.js'

const sampleOrder = {
  id: 'order-1', status: 'PENDING_PAYMENT', paymentStatus: 'UNPAID', inventoryReservedAt: new Date(), promotionId: 'promo-1',
  items: [{ bookId: 'book-1', quantity: 2 }], payment: { id: 'payment-1' },
}

test('VNPay response 24 cancels once, restores reserved stock and promotion, and records the reason', async () => {
  const calls: string[] = []
  const tx = {
    order: { updateMany: async (args: { data: { status: string } }) => { calls.push(`status:${args.data.status}`); return { count: 1 } } },
    orderNote: { create: async (args: { data: { content: string } }) => { calls.push(`note:${args.data.content}`) } },
    payment: { update: async (args: { data: { status: string } }) => { calls.push(`payment:${args.data.status}`) } },
  }
  const reason = vnpayFailureReason('24', 'ใช้ thẻ test hủy')
  const applied = await applyVnpayFailure(
    tx as never, sampleOrder, 'vnp-ref', reason,
    async (_tx, items) => { assert.equal(items[0]?.quantity, 2); calls.push('stock:restored') },
    async (_tx, promotionId) => { assert.equal(promotionId, 'promo-1'); calls.push('promotion:released') },
  )
  assert.equal(applied, true)
  assert.equal(reason, 'Khách hàng hủy thanh toán qua VNPay.')
  assert.deepEqual(calls, ['status:CANCELLED', 'stock:restored', 'promotion:released', 'payment:FAILED', `note:${reason}`])
})

test('replayed VNPay failure is idempotent and does not restore stock twice', async () => {
  let sideEffects = 0
  const tx = {
    order: { updateMany: async () => ({ count: 0 }) },
    orderNote: { create: async () => { sideEffects++ } },
    payment: { update: async () => { sideEffects++ } },
  }
  const applied = await applyVnpayFailure(tx as never, sampleOrder, 'vnp-ref', vnpayFailureReason('24', null), async () => { sideEffects++ }, async () => { sideEffects++ })
  assert.equal(applied, false)
  assert.equal(sideEffects, 0)
})
