import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { attachMentionedBooks, parseEditorialCategory } from './editorial.service.js'

describe('attachMentionedBooks', () => {
  it('resolves referenced slugs in post order and skips unavailable books', () => {
    const posts = [{ slug: 'feature', featuredBookSlugs: ['book-b', 'missing', 'book-a'] }]
    const books = [{ slug: 'book-a', title: 'A' }, { slug: 'book-b', title: 'B' }]
    assert.deepEqual(attachMentionedBooks(posts, books)[0]?.mentionedBooks.map((book) => book.slug), ['book-b', 'book-a'])
  })
})

describe('parseEditorialCategory', () => {
  it('accepts an optional category and rejects array query values', () => {
    assert.equal(parseEditorialCategory(undefined), undefined)
    assert.equal(parseEditorialCategory('Điểm sách & Phê bình'), 'Điểm sách & Phê bình')
    assert.throws(() => parseEditorialCategory(['Điểm sách & Phê bình']))
  })
})
