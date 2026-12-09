import { expirePendingPayments } from '../modules/orders/orders.service.js'

export function startPaymentExpiryJob() {
  const run = () => { void expirePendingPayments().catch((error) => console.error('Pending payment expiry job failed', error)) }
  run()
  const timer = setInterval(run, 60_000)
  timer.unref()
  return () => clearInterval(timer)
}
