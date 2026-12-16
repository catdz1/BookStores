import type { RequestHandler } from 'express'
import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { verifyVnpaySignature } from '../../services/vnpay.service.js'
import { markOrderPaid, markOrderPaymentFailed } from '../orders/orders.service.js'
import { vnpayFailureReason } from '../orders/vnpay-failure.js'

function queryValue(value: unknown) { return typeof value === 'string' ? value : null }

type VerifiedVnpayResult = {
  error?: { responseCode: string; message: string }
  query: Record<string, unknown>
  payment: Prisma.PaymentGetPayload<{ include: { order: true } }>
  reference: string
  eventId: string
  responseCode: string
  transactionStatus: string | null
}

async function verifyCallback(query: Record<string, unknown>): Promise<VerifiedVnpayResult> {
  if (!verifyVnpaySignature(query)) return { error: { responseCode: '97', message: 'Chữ ký thanh toán không hợp lệ.' }, query, payment: null as never, reference: '', eventId: '', responseCode: '', transactionStatus: null }
  const txnRef = queryValue(query.vnp_TxnRef)
  if (!txnRef) return { error: { responseCode: '01', message: 'Không tìm thấy mã đơn hàng.' }, query, payment: null as never, reference: '', eventId: '', responseCode: '', transactionStatus: null }
  const payment = await prisma.payment.findUnique({ where: { providerOrderCode: txnRef }, include: { order: true } })
  if (!payment || payment.method !== 'VNPAY') return { error: { responseCode: '01', message: 'Không tìm thấy đơn hàng VNPay.' }, query, payment: null as never, reference: '', eventId: '', responseCode: '', transactionStatus: null }
  const amount = Number(queryValue(query.vnp_Amount))
  if (!Number.isSafeInteger(amount) || amount / 100 !== payment.order.totalVnd) return { error: { responseCode: '04', message: 'Số tiền thanh toán không khớp với đơn hàng.' }, query, payment: null as never, reference: '', eventId: '', responseCode: '', transactionStatus: null }
  const responseCode = queryValue(query.vnp_ResponseCode) ?? '99'
  const transactionStatus = queryValue(query.vnp_TransactionStatus)
  const reference = queryValue(query.vnp_TransactionNo) ?? txnRef
  return { query, payment, reference, responseCode, transactionStatus, eventId: `vnpay-${txnRef}-${queryValue(query.vnp_TransactionNo) ?? responseCode}-${transactionStatus ?? 'unknown'}` }
}

async function currentOrder(paymentId: string) {
  return prisma.order.findUnique({ where: { id: paymentId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true, latePaymentAt: true } })
}

export const paymentsController = {
  // Browser return is a read-only view. IPN is the only callback allowed to mutate payment state.
  vnpayReturn: (async (req, res) => {
    const verified = await verifyCallback(req.query as Record<string, unknown>)
    if (verified.error) { res.status(verified.error.responseCode === '97' ? 400 : 200).json({ success: false, data: { success: false, ...verified.error, orderId: null, orderNumber: null } }); return }
    const order = await currentOrder(verified.payment.orderId)
    const isPaid = verified.responseCode === '00' && verified.transactionStatus === '00' && order?.paymentStatus === 'PAID'
    const late = Boolean(order?.latePaymentAt || (order?.status === 'CANCELLED' && verified.responseCode === '00'))
    const message = late ? 'Khoản thanh toán đến sau khi đơn đã hủy và cần được đối soát/hoàn tiền.' : isPaid ? 'Thanh toán thành công.' : order?.status === 'CANCELLED' ? 'Đơn hàng đã được hủy do giao dịch VNPay chưa hoàn tất.' : 'Thanh toán chưa hoàn tất. Đơn hàng đang chờ VNPay xác nhận.'
    res.json({ success: true, data: { success: isPaid && !late, responseCode: verified.responseCode, message, orderId: order?.id ?? verified.payment.orderId, orderNumber: order?.orderNumber ?? verified.payment.order.orderNumber, orderStatus: order?.status, paymentStatus: order?.paymentStatus, reconciliationRequired: late } })
  }) satisfies RequestHandler,
  vnpayIpn: (async (req, res) => {
    try {
      const verified = await verifyCallback(req.query as Record<string, unknown>)
      if (verified.error) { res.json({ RspCode: verified.error.responseCode, Message: verified.error.message }); return }
      const isPaid = verified.responseCode === '00' && verified.transactionStatus === '00'
      if (isPaid) await markOrderPaid(verified.payment.orderId, verified.reference, verified.eventId, verified.query as never)
      else if (verified.payment.order.status !== 'CANCELLED' && verified.payment.order.paymentStatus !== 'PAID') {
        await markOrderPaymentFailed(verified.payment.orderId, verified.reference, verified.eventId, verified.query as never, vnpayFailureReason(verified.responseCode, verified.transactionStatus))
      }
      const order = await currentOrder(verified.payment.orderId)
      if (isPaid && order?.latePaymentAt) { res.json({ RspCode: '00', Message: 'Late payment recorded for reconciliation' }); return }
      res.json({ RspCode: '00', Message: 'Confirm Success' })
    } catch (error) {
      console.error('VNPay IPN processing failed', error)
      res.json({ RspCode: '02', Message: 'Order processing error' })
    }
  }) satisfies RequestHandler,
}