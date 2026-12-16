import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import cors from 'cors'
import express from 'express'
import { createCorsOptions } from './cors-options.js'

test('CORS preflight permits storefront order creation with Idempotency-Key', async (t) => {
  const app = express()
  app.use(cors(createCorsOptions(['http://localhost:5173', 'http://localhost:5174'])))
  app.post('/api/v1/orders', (_req, res) => res.sendStatus(201))

  const server = createServer(app)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())

  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/orders`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type, x-client-app, idempotency-key',
    },
  })

  assert.ok(response.status === 200 || response.status === 204)
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
  const allowedHeaders = response.headers.get('access-control-allow-headers')?.toLowerCase() ?? ''
  assert.match(allowedHeaders, /(?:^|,\s*)idempotency-key(?:\s*,|$)/)
  assert.match(allowedHeaders, /(?:^|,\s*)x-client-app(?:\s*,|$)/)
  assert.match(allowedHeaders, /(?:^|,\s*)content-type(?:\s*,|$)/)
})
