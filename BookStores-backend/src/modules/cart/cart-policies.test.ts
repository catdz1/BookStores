import assert from 'node:assert/strict'
import test from 'node:test'
import { shouldRejectCartQuantity } from './cart-policies.js'

test('allows a shopper to reduce an overstocked cart line', () => {
  assert.equal(shouldRejectCartQuantity(4, 5, 3), false)
})

test('rejects increasing or creating a cart line above stock', () => {
  assert.equal(shouldRejectCartQuantity(6, 5, 3), true)
  assert.equal(shouldRejectCartQuantity(1, 0, 0), true)
})
