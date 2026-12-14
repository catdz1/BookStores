import assert from 'node:assert/strict'
import test from 'node:test'
import express from 'express'
import { createServer } from 'node:http'
import { createApiRateLimiter } from './rate-limit.middleware.js'

async function withServer(handler: (baseUrl: string) => Promise<void>) {
  const app = express()
  app.use(createApiRateLimiter({ windowMs: 60_000, limit: 2, message: 'Đã vượt giới hạn.' }, { nodeEnv: 'development' }))
  app.get('/', (_req, res) => res.json({ success: true }))
  const server = createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  try {
    await handler(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

test('rate limiter permits requests within limit and returns Vietnamese JSON 429 after limit', async () => {
  await withServer(async (baseUrl) => {
    assert.equal((await fetch(baseUrl)).status, 200)
    assert.equal((await fetch(baseUrl)).status, 200)
    const blocked = await fetch(baseUrl)
    assert.equal(blocked.status, 429)
    assert.deepEqual(await blocked.json(), { success: false, code: 'RATE_LIMITED', message: 'Đã vượt giới hạn.' })
  })
})

test('rate limiter is skipped in tests unless explicitly enabled', async () => {
  const app = express()
  app.use(createApiRateLimiter({ windowMs: 60_000, limit: 1, message: 'limit' }, { nodeEnv: 'test' }))
  app.get('/', (_req, res) => res.sendStatus(200))
  const server = createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  try {
    assert.equal((await fetch(`http://127.0.0.1:${address.port}`)).status, 200)
    assert.equal((await fetch(`http://127.0.0.1:${address.port}`)).status, 200)
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})
