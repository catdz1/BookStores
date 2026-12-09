import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildBookWhere, catalogQuerySchema } from './catalog.schemas.js'

describe('catalogQuerySchema', () => {
  it('accepts combined bookstore filters and requested sort modes', () => {
    const result = catalogQuerySchema.parse({ category: 'tinh-cam-ly', search: 'Jane Austen', minPrice: '75000', maxPrice: '360000', minRating: '4', language: 'Tiếng Việt', format: 'Bìa cứng', sort: 'rating_desc' })
    assert.equal(result.search, 'Jane Austen')
    assert.equal(result.minRating, 4)
    assert.equal(result.sort, 'rating_desc')
  })

  it('rejects out-of-range rating and invalid sort modes', () => {
    assert.equal(catalogQuerySchema.safeParse({ minRating: '6' }).success, false)
    assert.equal(catalogQuerySchema.safeParse({ sort: 'random' }).success, false)
  })

  it('composes category, search, language, and format while price ranges use effective sale prices in the service', () => {
    const query = catalogQuerySchema.parse({ category: 'tinh-cam-tam-ly', search: 'Austen', minPrice: '75000', maxPrice: '180000', language: 'Tiếng Anh', format: 'Bìa cứng' })
    const where = buildBookWhere(query)
    assert.equal(where.active, true)
    assert.deepEqual(where.category, { slug: 'tinh-cam-tam-ly', active: true })
    assert.equal('priceVnd' in where, false)
    assert.equal(where.language, 'Tiếng Anh')
    assert.equal(where.format, 'Bìa cứng')
    assert.equal(where.OR?.length, 3)
  })
})
