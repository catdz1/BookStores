import assert from 'node:assert/strict'
import test from 'node:test'
import { runIdempotentCreate } from './idempotent-create.js'

test('retrying one idempotency key after a create commit returns the same record', async () => {
  const records = new Map<string, { id: string }>()
  let creates = 0
  const submit = () => runIdempotentCreate('same-checkout-key', async () => records.get('same-checkout-key') ?? null, async () => {
    creates += 1
    if (records.has('same-checkout-key')) throw Object.assign(new Error('duplicate key'), { code: 'P2002' })
    const record = { id: 'order-1' }
    records.set('same-checkout-key', record)
    return record
  })
  const [first, retry] = await Promise.all([submit(), submit()])
  assert.equal(first.value.id, retry.value.id)
  assert.equal([first.replayed, retry.replayed].filter(Boolean).length, 1)
  assert.equal(creates, 2)
})

test('unique errors unrelated to an existing idempotency record are rethrown', async () => {
  await assert.rejects(runIdempotentCreate('missing-record', async () => null, async () => { throw Object.assign(new Error('other unique constraint'), { code: 'P2002' }) }), /other unique constraint/)
})
