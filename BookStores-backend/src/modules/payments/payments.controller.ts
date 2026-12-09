import type { RequestHandler } from 'express'
import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { verifyPayosWebhook } from '../../services/payos.service.js'
import { markOrderPaid, markOrderPaymentFailed } from '../orders/orders.service.js'
import { routeParam } from '../../lib/route-param.js'

export const paymentsController = {
  status: (async (req, res) => {
    const payment = await prisma.payment.findFirst({ where: { providerOrderCode: routeParam(req, 'orderCode'), order: { is: { userId: req.user!.id } } }, include: { order: true } })
    if (!payment) throw new HttpError(404, 'Không tìm thấy giao dịch.', 'PAYMENT_NOT_FOUND')
    res.json({ success: true, data: { orderId: payment.orderId, orderNumber: payment.order.orderNumber, orderStatus: payment.order.status, paymentStatus: payment.status, totalVnd: payment.order.totalVnd } })
  }) satisfies RequestHandler,
  payosWebhook: (async (req, res) => {
    let data
    try { data = await verifyPayosWebhook(req.body) }
    catch { throw new HttpError(400, 'Chữ ký webhook PayOS không hợp lệ.', 'INVALID_WEBHOOK_SIGNATURE') }
    const orderCode = String(data.orderCode)
    const payment = await prisma.payment.findUnique({ where: { providerOrderCode: orderCode }, include: { order: true } })
    if (!payment) throw new HttpError(404, 'Không tìm thấy đơn hàng của giao dịch.', 'PAYMENT_NOT_FOUND')
    if (data.amount !== payment.order.totalVnd) throw new HttpError(400, 'Số tiền webhook không khớp đơn hàng.', 'PAYMENT_AMOUNT_MISMATCH')
    const eventId = `payos-${orderCode}-${data.reference}`
    if (data.code === '00') {
      await markOrderPaid(payment.orderId, data.reference, eventId, req.body)
    } else {
      await markOrderPaymentFailed(payment.orderId, data.reference, eventId, req.body)
    }
    res.status(200).json({ success: true })
  }) satisfies RequestHandler,
}
