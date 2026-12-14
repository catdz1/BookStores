import { env } from '../config/env.js'
import { expirePendingVnpayOrders } from '../modules/orders/orders.service.js'
import { VNPAY_CLEANUP_INTERVAL_MS } from '../modules/orders/vnpay-expiry.js'

type Scheduler = {
  setInterval: (callback: () => void, delay: number) => ReturnType<typeof setInterval>
  clearInterval: (timer: ReturnType<typeof setInterval>) => void
}

type VnpayCleanupOptions = {
  nodeEnv?: string
  sweep?: () => Promise<unknown>
  scheduler?: Scheduler
  intervalMs?: number
}

export function startVnpayCleanupJob(options: VnpayCleanupOptions = {}) {
  if ((options.nodeEnv ?? env.NODE_ENV) === 'test') return () => undefined

  const scheduler = options.scheduler ?? globalThis
  const sweep = options.sweep ?? expirePendingVnpayOrders
  let isRunning = false
  let stopped = false

  const run = async () => {
    if (isRunning || stopped) return
    isRunning = true
    try {
      await sweep()
    } catch (error) {
      console.error('VNPay expiry sweep failed', error)
    } finally {
      isRunning = false
    }
  }

  void run()
  const timer = scheduler.setInterval(() => void run(), options.intervalMs ?? VNPAY_CLEANUP_INTERVAL_MS)
  if ('unref' in timer && typeof timer.unref === 'function') timer.unref()

  return () => {
    stopped = true
    scheduler.clearInterval(timer)
  }
}
