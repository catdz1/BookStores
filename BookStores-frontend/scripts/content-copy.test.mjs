import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { URL } from 'node:url'

const storefront = readFileSync(new URL('../src/pages/storefront.tsx', import.meta.url), 'utf8')
const adminBooks = readFileSync(new URL('../../BookStores-admin/src/pages/books-page.tsx', import.meta.url), 'utf8')
const adminBookForm = readFileSync(new URL('../../BookStores-admin/src/pages/book-form-page.tsx', import.meta.url), 'utf8')

describe('Vietnamese storefront copy', () => {
  it('keeps readable bestseller labels and navigation', () => {
    assert.ok(storefront.includes('Sách bán chạy nhất'))
    assert.ok(storefront.includes('Khám phá thêm'))
  })

  it('keeps readable admin catalog actions', () => {
    assert.ok(adminBooks.includes('Quản lý Sách'))
    assert.ok(adminBookForm.includes('Thêm sách mới'))
  })
})
