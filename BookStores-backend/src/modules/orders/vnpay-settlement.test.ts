import assert from 'node:assert/strict'
import test from 'node:test'
import { decideVnpaySettlement } from './vnpay-settlement.js'

test('VNPay settlement is idempotent for the same provider transaction and rejects a different reference', () => {
  assert.equal(decideVnpaySettlement({ orderStatus: 'PLACED', paymentStatus: 'PAID', paymentReference: 'txn-7', incomingReference: 'txn-7' }), 'IDEMPOTENT')
  assert.equal(decideVnpaySettlement({ orderStatus: 'PLACED', paymentStatus: 'PAID', paymentReference: 'txn-7', incomingReference: 'txn-8' }), 'REJECT')
})

test('VNPay settlement never reactivates an expired cancelled order and only accepts eligible unpaid orders', () => {
  assert.equal(decideVnpaySettlement({ orderStatus: 'CANCELLED', paymentStatus: 'FAILED', paymentReference: null, incomingReference: 'late-txn' }), 'LATE_PAYMENT_RECONCILIATION')
  assert.equal(decideVnpaySettlement({ orderStatus: 'PENDING_PAYMENT', paymentStatus: 'UNPAID', paymentReference: null, incomingReference: 'txn-1' }), 'SETTLE')
  assert.equal(decideVnpaySettlement({ orderStatus: 'DELIVERED', paymentStatus: 'UNPAID', paymentReference: null, incomingReference: 'txn-2' }), 'REJECT')
})