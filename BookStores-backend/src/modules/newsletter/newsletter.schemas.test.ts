import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { newsletterInputSchema } from './newsletter.schemas.js'

describe('newsletterInputSchema', () => {
  it('normalizes email addresses before storing them', () => {
    assert.equal(newsletterInputSchema.parse({ email: '  Reader@Example.com ' }).email, 'reader@example.com')
  })

  it('rejects malformed addresses', () => {
    assert.equal(newsletterInputSchema.safeParse({ email: 'reader-at-example' }).success, false)
  })
})
