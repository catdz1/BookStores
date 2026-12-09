import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { contactInputSchema } from './contact.schemas.js'

describe('contactInputSchema', () => {
  it('accepts a valid contact request', () => {
    assert.equal(contactInputSchema.safeParse({ name: 'Nguyễn An', email: 'an@example.com', subject: 'Hỏi về sách', message: 'Mình muốn hỏi về thời gian giao hàng.' }).success, true)
  })

  it('rejects an invalid email or blank message', () => {
    assert.equal(contactInputSchema.safeParse({ name: 'An', email: 'bad', subject: 'Hỏi', message: 'Nội dung' }).success, false)
    assert.equal(contactInputSchema.safeParse({ name: 'An', email: 'an@example.com', subject: 'Hỏi', message: ' ' }).success, false)
  })
})
