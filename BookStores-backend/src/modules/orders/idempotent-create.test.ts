import assert from 'node:assert/strict'
import test from 'node:test'
import { HttpError } from '../../lib/http-error.js'
import { findIdempotentReplay } from './idempotent-create.js'

test('idempotency mismatch is rejected with a conflict', async () => {
  await assert.rejects(
    findIdempotentReplay(async () => ({ id: 'order-1', idempotencyHash: 'hash-old' }), 'hash-new'),
    (error) => error instanceof HttpError && error.statusCode === 409 && error.code === 'IDEMPOTENCY_PAYLOAD_MISMATCH',
  )
})

test('a concurrent unique conflict retries reads up to three times before returning the committed order', async () => {
  let reads = 0
  let waits = 0
  const result = await findIdempotentReplay(async () => {
    reads += 1
    return reads < 4 ? null : { id: 'order-1', idempotencyHash: 'hash-1' }
  }, 'hash-1', 3, 100, async (ms) => { assert.equal(ms, 100); waits += 1 })
  assert.equal(result?.id, 'order-1')
  assert.equal(reads, 4)
  assert.equal(waits, 3)
})

test('missing idempotency order stops after the configured retries', async () => {
  let reads = 0
  const result = await findIdempotentReplay(async () => { reads += 1; return null }, 'hash-1', 3, 100, async () => {})
  assert.equal(result, null)
  assert.equal(reads, 4)
})
