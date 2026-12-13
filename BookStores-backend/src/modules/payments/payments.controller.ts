import type { RequestHandler } from 'express'
import { prisma } from '../../lib/prisma.js'
import { verifyVnpaySignature } from '../../services/vnpay.service.js'
import { markOrderPaid, markOrderPaymentFailed } from '../orders/orders.service.js'
import { vnpayFailureReason } from '../orders/vnpay-failure.js'

function queryValue(value: unknown) {
  return typeof value === 'string' ? value : null
}

async function processVnpayReturn(query: Record<string, unknown>) {
  if (!verifyVnpaySignature(query)) return { success: false, responseCode: '97', message: 'Chữ ký thanh toán không hợp lệ.', orderId: null, orderNumber: null }
  const txnRef = queryValue(query.vnp_TxnRef)
  const amount = Number(queryValue(query.vnp_Amount))
  const responseCode = queryValue(query.vnp_ResponseCode) ?? '99'
  const transactionStatus = queryValue(query.vnp_TransactionStatus)
  if (!txnRef) return { success: false, responseCode: '01', message: 'Không tìm thấy mã đơn hàng.', orderId: null, orderNumber: null }
  const payment = await prisma.payment.findUnique({ where: { providerOrderCode: txnRef }, include: { order: true } })
  if (!payment || payment.method !== 'VNPAY') return { success: false, responseCode: '01', message: 'Không tìm thấy đơn hàng.', orderId: null, orderNumber: txnRef }
  if (!Number.isSafeInteger(amount) || amount / 100 !== payment.order.totalVnd) return { success: false, responseCode: '04', message: 'Số tiền thanh toán không khớp với đơn hàng.', orderId: payment.orderId, orderNumber: payment.order.orderNumber }

  const isPaid = responseCode === '00' && transactionStatus === '00'
  const reference = queryValue(query.vnp_TransactionNo) ?? txnRef
  const eventId = `vnpay-${txnRef}-${queryValue(query.vnp_TransactionNo) ?? responseCode}-${transactionStatus ?? 'unknown'}`
  if (isPaid && payment.order.status === 'CANCELLED') return { success: false, responseCode: '02', message: 'Đơn hàng đã kết thúc trước khi nhận được xác nhận thanh toán.', orderId: payment.orderId, orderNumber: payment.order.orderNumber }
  if (isPaid) await markOrderPaid(payment.orderId, reference, eventId, query as never)
  else if (payment.order.status !== 'CANCELLED' && payment.order.paymentStatus !== 'PAID') await markOrderPaymentFailed(payment.orderId, reference, eventId, query as never, vnpayFailureReason(responseCode, transactionStatus))

  const latest = await prisma.order.findUnique({ where: { id: payment.orderId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true } })
  const success = latest?.paymentStatus === 'PAID'
  const message = success ? 'Thanh toán thành công.' : latest?.status === 'CANCELLED' && responseCode === '24' ? 'Đơn hàng đã được hủy do khách hủy thanh toán VNPay.' : latest?.status === 'CANCELLED' ? `Đơn hàng đã được hủy vì thanh toán VNPay không thành công (mã ${responseCode}).` : 'Thanh toán chưa hoàn tất.'
  return { success, responseCode, message, orderId: latest?.id ?? payment.orderId, orderNumber: latest?.orderNumber ?? payment.order.orderNumber, orderStatus: latest?.status, paymentStatus: latest?.paymentStatus }
}

export const paymentsController = {
  vnpayReturn: (async (req, res) => {
    const result = await processVnpayReturn(req.query as Record<string, unknown>)
    res.status(result.responseCode === '97' ? 400 : 200).json({ success: result.success, data: result })
  }) satisfies RequestHandler,
  vnpayIpn: (async (req, res) => {
    let result: Awaited<ReturnType<typeof processVnpayReturn>>
    try { result = await processVnpayReturn(req.query as Record<string, unknown>) }
    catch (error) { console.error('VNPay IPN processing failed', error); res.json({ RspCode: '02', Message: 'Order processing error' }); return }
    const responseCode = result.success || result.orderStatus === 'CANCELLED' && result.paymentStatus === 'FAILED' ? '00' : ['97', '01', '04'].includes(result.responseCode) ? result.responseCode : '02'
    const message = responseCode === '00' ? 'Confirm Success' : responseCode === '97' ? 'Invalid Signature' : responseCode === '01' ? 'Order not found' : responseCode === '04' ? 'Invalid amount' : 'Order already confirmed'
    res.json({ RspCode: responseCode, Message: message })
  }) satisfies RequestHandler,
}
