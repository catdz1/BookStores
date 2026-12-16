export type VnpaySettlementState = { orderStatus: string; paymentStatus: string; paymentReference: string | null; incomingReference: string }
export type VnpaySettlementDecision = 'IDEMPOTENT' | 'LATE_PAYMENT_RECONCILIATION' | 'SETTLE' | 'REJECT'
export function decideVnpaySettlement(state: VnpaySettlementState): VnpaySettlementDecision {
  if (state.paymentStatus === 'PAID') return state.paymentReference === state.incomingReference ? 'IDEMPOTENT' : 'REJECT'
  if (state.orderStatus === 'CANCELLED') return 'LATE_PAYMENT_RECONCILIATION'
  if ((state.orderStatus === 'PENDING_PAYMENT' || state.orderStatus === 'PLACED') && state.paymentStatus === 'UNPAID') return 'SETTLE'
  return 'REJECT'
}