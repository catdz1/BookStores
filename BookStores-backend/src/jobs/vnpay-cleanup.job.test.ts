import assert from 'node:assert/strict'
import test from 'node:test'
import { startVnpayCleanupJob } from './vnpay-cleanup.job.js'
import { VNPAY_CLEANUP_INTERVAL_MS } from '../modules/orders/vnpay-expiry.js'

test('cleanup job does not start in test environment', () => {
  let scheduled = false
  const stop = startVnpayCleanupJob({
    nodeEnv: 'test',
    sweep: async () => undefined,
    scheduler: { setInterval: () => { scheduled = true; return {} as ReturnType<typeof setInterval> }, clearInterval: () => undefined },
  })
  stop()
  assert.equal(scheduled, false)
})

test('cleanup job uses five minute interval, prevents overlap, and clears timer on stop', async () => {
  let callback: (() => void) | undefined
  let delay = 0
  let cleared = false
  let finishSweep: (() => void) | undefined
  let runs = 0
  const timer = {} as ReturnType<typeof setInterval>
  const stop = startVnpayCleanupJob({
    nodeEnv: 'development',
    sweep: () => {
      runs += 1
      return new Promise<void>((resolve) => { finishSweep = resolve })
    },
    intervalMs: VNPAY_CLEANUP_INTERVAL_MS,
    scheduler: {
      setInterval: (handler, ms) => { callback = handler; delay = ms; return timer },
      clearInterval: (received) => { assert.equal(received, timer); cleared = true },
    },
  })
  await Promise.resolve()
  callback?.()
  assert.equal(runs, 1)
  assert.equal(delay, 5 * 60_000)
  finishSweep?.()
  await Promise.resolve()
  stop()
  assert.equal(cleared, true)
})
