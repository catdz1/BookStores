import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('createOrder resolves the carrier quote before opening its serializable transaction', async () => {
  const source = await readFile(new URL('./orders.service.ts', import.meta.url), 'utf8')
  const start = source.indexOf('export async function createOrder(')
  const end = source.indexOf('export async function getCheckoutQuote(', start)
  assert.notEqual(start, -1)
  assert.notEqual(end, -1)
  const createOrderSource = source.slice(start, end)
  const quoteAt = createOrderSource.indexOf('await getShippingQuote(')
  const transactionAt = createOrderSource.indexOf('prisma.$transaction(')
  assert.notEqual(quoteAt, -1)
  assert.notEqual(transactionAt, -1)
  assert.ok(quoteAt < transactionAt, 'carrier HTTP request must finish before database transaction starts')
})
