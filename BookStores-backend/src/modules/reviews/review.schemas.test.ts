import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { reviewInputSchema } from './review.schemas.js'

describe('reviewInputSchema', () => {
  it('accepts a 1-to-5 star customer review', () => {
    assert.equal(reviewInputSchema.parse({ rating: 5, comment: 'Giao hàng nhanh, nội dung dễ đọc.' }).rating, 5)
  })

  it('rejects ratings outside 1 to 5 and empty comments', () => {
    assert.equal(reviewInputSchema.safeParse({ rating: 6, comment: 'Too many stars' }).success, false)
    assert.equal(reviewInputSchema.safeParse({ rating: 4, comment: '   ' }).success, false)
  })
})
