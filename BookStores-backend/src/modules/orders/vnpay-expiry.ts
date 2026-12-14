export const VNPAY_PAYMENT_TTL_MS = 15 * 60_000
export const VNPAY_CLEANUP_INTERVAL_MS = 5 * 60_000

export type ExpirableVnpayOrder = {
  id: string
  orderNumber: string
  paymentMethod: string
  status: string
  paymentStatus: string
  createdAt: Date
}

export function vnpayExpiryCutoff(now: Date) {
  return new Date(now.getTime() - VNPAY_PAYMENT_TTL_MS)
}

export function expiredVnpayOrdersWhere(now: Date) {
  return {
    paymentMethod: 'VNPAY' as const,
    status: 'PENDING_PAYMENT' as const,
    paymentStatus: 'UNPAID' as const,
    createdAt: { lte: vnpayExpiryCutoff(now) },
    payment: { is: { status: 'UNPAID' as const } },
  }
}

export async function sweepExpiredVnpayOrders(
  candidates: readonly ExpirableVnpayOrder[],
  cancelOnce: (order: ExpirableVnpayOrder) => Promise<boolean>,
  now: Date,
) {
  const cutoff = vnpayExpiryCutoff(now).getTime()
  let cancelled = 0
  for (const order of candidates) {
    if (order.paymentMethod !== 'VNPAY' || order.status !== 'PENDING_PAYMENT' || order.paymentStatus !== 'UNPAID' || order.createdAt.getTime() > cutoff) continue
    if (await cancelOnce(order)) cancelled += 1
  }
  return cancelled
}
