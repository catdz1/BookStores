import { OrderStatus, PaymentStatus, Prisma } from '../../generated/prisma/client.js'
import type { restoreOrderInventory } from './order-inventory.js'

type FailedOrder = {
  id: string
  status: string
  paymentStatus: string
  inventoryReservedAt: Date | null
  promotionId: string | null
  items: Array<{ bookId: string | null; quantity: number }>
  payment: { id: string } | null
}

type VnpayFailureTx = Pick<Prisma.TransactionClient, 'order' | 'orderNote' | 'payment' | 'book' | 'promotion'>
type RestoreInventory = typeof restoreOrderInventory
type ReleasePromotion = (tx: Prisma.TransactionClient, promotionId: string | null) => Promise<void>

export function vnpayFailureReason(responseCode: string, transactionStatus: string | null) {
  if (responseCode === '24') return 'Khách hàng hủy thanh toán qua VNPay.'
  return `Thanh toán VNPay không thành công (Mã: ${responseCode}${transactionStatus ? `, trạng thái: ${transactionStatus}` : ''}).`
}

export async function applyVnpayFailure(
  tx: VnpayFailureTx,
  order: FailedOrder,
  providerRef: string,
  reason: string,
  restoreInventory: RestoreInventory,
  releasePromotion: ReleasePromotion,
) {
  const changed = await tx.order.updateMany({
    where: { id: order.id, status: { not: OrderStatus.CANCELLED }, paymentStatus: { not: PaymentStatus.PAID } },
    data: { status: OrderStatus.CANCELLED, cancelledAt: new Date(), paymentStatus: PaymentStatus.FAILED },
  })
  if (changed.count !== 1) return false

  if (order.inventoryReservedAt) await restoreInventory(tx as Prisma.TransactionClient, order.items)
  await releasePromotion(tx as Prisma.TransactionClient, order.promotionId)
  if (order.payment) await tx.payment.update({ where: { id: order.payment.id }, data: { status: PaymentStatus.FAILED, providerRef, lastWebhookAt: new Date() } })
  await tx.orderNote.create({ data: { orderId: order.id, authorName: 'VNPay', content: reason } })
  return true
}
