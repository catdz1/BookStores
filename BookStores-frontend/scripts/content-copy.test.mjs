import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const storefront = readFileSync(new URL('../src/pages/storefront.tsx', import.meta.url), 'utf8')
const adminBooks = readFileSync(new URL('../../BookStores-admin/src/pages/books-page.tsx', import.meta.url), 'utf8')
const adminBookForm = readFileSync(new URL('../../BookStores-admin/src/pages/book-form-page.tsx', import.meta.url), 'utf8')

const checkedFiles = [
  '../src/App.tsx',
  '../src/components/catalog/book-card.tsx',
  '../src/components/catalog/review-section.tsx',
  '../src/components/layout/site-header.tsx',
  '../src/features/auth/auth-pages.tsx',
  '../src/lib/api-client.ts',
  '../src/pages/account.tsx',
  '../src/pages/cart-checkout.tsx',
  '../src/pages/content.tsx',
  '../src/pages/editorial-content.ts',
  '../src/pages/policies.tsx',
  '../src/pages/storefront.tsx',
  '../../BookStores-admin/src/pages/book-form-page.tsx',
  '../../BookStores-admin/src/pages/books-page.tsx',
  '../../BookStores-admin/src/pages/categories-page.tsx',
  '../../BookStores-admin/src/pages/customers-page.tsx',
  '../../BookStores-admin/src/pages/order-detail-page.tsx',
  '../../BookStores-admin/src/pages/orders-page.tsx',
  '../../BookStores-admin/src/pages/overview-page.tsx',
  '../../BookStores-admin/src/pages/placeholder-page.tsx',
  '../../BookStores-admin/src/pages/settings-page.tsx',
].map((relative) => fileURLToPath(new URL(relative, import.meta.url)))

const backendSrc = fileURLToPath(new URL('../../BookStores-backend/src/', import.meta.url))
const sourceExtension = /\.(?:ts|tsx|js|jsx|json|css|html)$/i
function collectSourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name)
    if (entry.isDirectory()) return collectSourceFiles(filename)
    return sourceExtension.test(entry.name) ? [filename] : []
  })
}

const mojibakePattern = /(?:\u00c3[\u0080-\u00ff]|\u00c2[\u0080-\u00ff]|\u00c6[\u0080-\u00ff]|\u00c4[\u0080-\u00ff]|\u00e1[\u00ba\u00bb]|\u00e2\u20ac|\u00ef\u00bb\u00bf)/u

describe('Vietnamese storefront copy', () => {
  it('keeps readable bestseller labels and navigation', () => {
    assert.ok(storefront.includes('Sách bán chạy nhất'))
    assert.ok(storefront.includes('Khám phá thêm'))
  })

  it('keeps readable admin catalog actions', () => {
    assert.ok(adminBooks.includes('Quản lý Sách'))
    assert.ok(adminBookForm.includes('Thêm sách mới'))
  })

  it('rejects repeated UTF-8/Windows-1252 mojibake in UI and backend source', () => {
    const files = [...checkedFiles, ...collectSourceFiles(backendSrc)]
    const failures = []
    for (const filename of files) {
      const contents = readFileSync(filename, 'utf8')
      if (contents.startsWith('\uFEFF')) failures.push(`${filename}: UTF-8 BOM`)
      if (mojibakePattern.test(contents)) failures.push(`${filename}: mojibake marker`)
    }
    assert.deepEqual(failures, [])
  })
})
