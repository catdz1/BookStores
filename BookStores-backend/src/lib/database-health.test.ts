import assert from 'node:assert/strict'
import test from 'node:test'
import { checkDatabaseHealth } from './database-health.js'

test('database health reports up after a successful query', async () => {
  assert.deepEqual(await checkDatabaseHealth(async () => 1), { status: 'ok', database: 'up' })
})

test('database health reports degraded when the query fails', async () => {
  assert.deepEqual(await checkDatabaseHealth(async () => { throw new Error('database unavailable') }), { status: 'degraded', database: 'down' })
})
