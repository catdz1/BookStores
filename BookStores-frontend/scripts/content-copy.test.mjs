import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { URL } from 'node:url'

const storefront = readFileSync(new URL('../src/pages/storefront.tsx', import.meta.url), 'utf8')
const admin = readFileSync(new URL('../src/pages/admin.tsx', import.meta.url), 'utf8')

describe('Vietnamese storefront copy', () => {
  it('keeps readable bestseller labels and errors', () => {
    assert.ok(storefront.includes('Sách bán chạy nhất'))
    assert.ok(storefront.includes('Không tải được danh sách sách bán chạy.'))
  })

  it('keeps readable admin review and contact labels', () => {
    assert.ok(admin.includes('Đánh giá khách hàng'))
    assert.ok(admin.includes('Xóa bình luận'))
    assert.ok(admin.includes('Tin nhắn liên hệ'))
  })
})
