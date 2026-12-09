import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { toggleWishlistAction, wishlistToggleSchema } from './wishlist.schemas.js'

describe('wishlist toggle', () => {
  it('validates a book id and alternates between adding and removing', () => {
    assert.equal(wishlistToggleSchema.parse({ bookId: 'book-1' }).bookId, 'book-1')
    assert.equal(toggleWishlistAction(false), 'ADD')
    assert.equal(toggleWishlistAction(true), 'REMOVE')
  })
})
