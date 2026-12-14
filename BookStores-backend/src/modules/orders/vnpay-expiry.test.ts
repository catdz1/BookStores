import assert from 'node:assert/strict'
import test from 'node:test'
import { formatVnpayDate, vnpayExpireDate } from '../../services/vnpay.service.js'
import { expiredVnpayOrdersWhere, sweepExpiredVnpayOrders, VNPAY_PAYMENT_TTL_MS, type ExpirableVnpayOrder } from './vnpay-expiry.js'

test('expiry query only selects unpaid pending VNPay orders beyond 15 minutes', () => {
  const now = new Date('2026-12-14T17:00:00.000Z')
  assert.deepEqual(expiredVnpayOrdersWhere(now), {
    paymentMethod: 'VNPAY',
    status: 'PENDING_PAYMENT',
    paymentStatus: 'UNPAID',
    createdAt: { lte: new Date('2026-12-14T16:45:00.000Z') },
    payment: { is: { status: 'UNPAID' } },
  })
  assert.equal(VNPAY_PAYMENT_TTL_MS, 15 * 60_000)
})

test('expiry sweep cancels only expired unpaid VNPay orders and remains idempotent', async () => {
  const now = new Date('2026-12-14T17:00:00.000Z')
  const expired = new Date('2026-12-14T16:44:00.000Z')
  const recent = new Date('2026-12-14T16:50:00.000Z')
  const candidates: ExpirableVnpayOrder[] = [
    { id: 'expired', orderNumber: 'BS-1', paymentMethod: 'VNPAY', status: 'PENDING_PAYMENT', paymentStatus: 'UNPAID', createdAt: expired },
    { id: 'recent', orderNumber: 'BS-2', paymentMethod: 'VNPAY', status: 'PENDING_PAYMENT', paymentStatus: 'UNPAID', createdAt: recent },
    { id: 'paid', orderNumber: 'BS-3', paymentMethod: 'VNPAY', status: 'PENDING_PAYMENT', paymentStatus: 'PAID', createdAt: expired },
    { id: 'cod', orderNumber: 'BS-4', paymentMethod: 'COD', status: 'PENDING_PAYMENT', paymentStatus: 'UNPAID', createdAt: expired },
    { id: 'cancelled', orderNumber: 'BS-5', paymentMethod: 'VNPAY', status: 'CANCELLED', paymentStatus: 'UNPAID', createdAt: expired },
  ]
  const eventIds = new Set<string>()
  let stockRestores = 0
  let voucherRestores = 0
  const cancelOnce = async (order: ExpirableVnpayOrder) => {
    const eventId = `vnpay-expired-${order.id}`
    if (eventIds.has(eventId)) return false
    eventIds.add(eventId)
    stockRestores += 1
    voucherRestores += 1
    return true
  }
  assert.equal(await sweepExpiredVnpayOrders(candidates, cancelOnce, now), 1)
  assert.equal(await sweepExpiredVnpayOrders(candidates, cancelOnce, now), 0)
  assert.equal(stockRestores, 1)
  assert.equal(voucherRestores, 1)
})

test('VNPay dates are formatted in Vietnam UTC+7, including date rollover', () => {
  const now = new Date('2026-12-14T16:55:00.000Z')
  assert.equal(formatVnpayDate(now), '20261214235500')
  assert.equal(vnpayExpireDate(now), '20261215001000')
})
