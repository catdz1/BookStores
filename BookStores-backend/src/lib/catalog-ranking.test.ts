import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { rankBestSellers, sortCatalogBooks } from './catalog-ranking.js'

const makeBook = (id: string, soldCount: number, averageRating: number, featured = false) => ({ id, soldCount, averageRating, reviewCount: 2, featured, updatedAt: '2026-12-01T00:00:00.000Z' })

describe('rankBestSellers', () => {
  it('ranks real sold quantity before fallback candidates', () => {
    const result = rankBestSellers([
      makeBook('fallback', 0, 5, true),
      makeBook('best', 12, 3.5),
      makeBook('second', 8, 4),
    ], 3)
    assert.deepEqual(result.map((book) => book.id), ['best', 'second', 'fallback'])
  })

  it('fills the requested limit with distinct unrated featured and recent books', () => {
    const books = [makeBook('sale', 1, 0), makeBook('rated', 0, 4.8), makeBook('featured', 0, 0, true), makeBook('recent', 0, 0)]
    const result = rankBestSellers(books, 8)
    assert.deepEqual(result.map((book) => book.id), ['sale', 'rated', 'featured', 'recent'])
    assert.equal(new Set(result.map((book) => book.id)).size, result.length)
  })

  it('returns an empty list when there are no active catalog candidates', () => {
    assert.deepEqual(rankBestSellers([], 8), [])
  })
})

describe('sortCatalogBooks', () => {
  it('sorts rating_desc by average rating and bestselling by units sold', () => {
    const books = [
      { slug: 'new', averageRating: 4.8, reviewCount: 2, soldCount: 3, priceVnd: 100000, createdAt: '2026-12-03' },
      { slug: 'popular', averageRating: 4.2, reviewCount: 15, soldCount: 21, priceVnd: 90000, createdAt: '2026-12-01' },
      { slug: 'rated', averageRating: 4.9, reviewCount: 10, soldCount: 10, priceVnd: 110000, createdAt: '2026-12-02' },
    ]
    assert.deepEqual(sortCatalogBooks(books, 'rating_desc').map((book) => book.slug), ['rated', 'new', 'popular'])
    assert.deepEqual(sortCatalogBooks(books, 'bestselling').map((book) => book.slug), ['popular', 'rated', 'new'])
  })

  it('sorts by effective sale price when a valid discount is present', () => {
    const books = [
      { slug: 'regular', averageRating: 0, reviewCount: 0, priceVnd: 100000, salePrice: null, createdAt: '2026-12-03' },
      { slug: 'discounted', averageRating: 0, reviewCount: 0, priceVnd: 150000, salePrice: 80000, createdAt: '2026-12-02' },
      { slug: 'invalid-sale', averageRating: 0, reviewCount: 0, priceVnd: 90000, salePrice: 0, createdAt: '2026-12-01' },
    ]

    assert.deepEqual(sortCatalogBooks(books, 'price_asc').map((book) => book.slug), ['discounted', 'invalid-sale', 'regular'])
    assert.deepEqual(sortCatalogBooks(books, 'price_desc').map((book) => book.slug), ['regular', 'invalid-sale', 'discounted'])
  })
})
