import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { reviewPurchaseWhere } from './review-eligibility.js'

describe('reviewPurchaseWhere', () => {
  it('requires a paid, delivered order containing the book from this customer', () => {
    assert.deepEqual(reviewPurchaseWhere('book-1', 'user-1'), {
      userId: 'user-1',
      status: 'DELIVERED',
      paymentStatus: 'PAID',
      items: { some: { bookId: 'book-1' } },
    })
  })
})
