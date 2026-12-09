import test from 'node:test'
import assert from 'node:assert/strict'
import { adminBookSchema, customerTier } from './admin.schemas.js'

test('admin book form rejects a sale price that is not lower than list price', () => {
  const result = adminBookSchema.safeParse({ title: 'Book', author: 'Author', description: 'Description', priceVnd: 100_000, salePrice: 100_000, stock: 2, categoryId: 'category' })
  assert.equal(result.success, false)
})

test('customer tiers use order count and spend thresholds', () => {
  assert.equal(customerTier(1, 100_000), 'Thành viên')
  assert.equal(customerTier(3, 100_000), 'Thân thiết')
  assert.equal(customerTier(1, 10_000_000), 'VIP')
})
