import type { RequestHandler } from 'express'
import { OrderStatus } from '../../generated/prisma/client.js'
import { z } from 'zod'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { checkoutSchema, orderStatusSchema } from './orders.schemas.js'
import { cancelOrder, createOrder, getCheckoutQuote, getCustomerOrder, listAdminOrders, listCustomerOrders, updateAdminOrder } from './orders.service.js'
import { routeParam } from '../../lib/route-param.js'

export const ordersController = {
  quote: (async (req, res) => { const input = z.object({ promotionCode: z.string().trim().max(40).optional().nullable() }).parse(req.body); res.json({ success: true, data: await getCheckoutQuote(req.user!.id, input.promotionCode) }) }) satisfies RequestHandler,
  create: (async (req, res) => { const input = checkoutSchema.parse(req.body); const order = await createOrder(req.user!.id, input); res.status(201).json({ success: true, data: { order } }) }) satisfies RequestHandler,
  mine: (async (req, res) => { const items = await listCustomerOrders(req.user!.id); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  detail: (async (req, res) => { const order = await getCustomerOrder(req.user!.id, routeParam(req, 'id')); res.json({ success: true, data: { order } }) }) satisfies RequestHandler,
  cancel: (async (req, res) => { res.json({ success: true, data: await cancelOrder(req.user!.id, routeParam(req, 'id')) }) }) satisfies RequestHandler,
  adminList: (async (req, res) => {
    const input = z.object({ status: z.nativeEnum(OrderStatus).optional(), q: z.string().trim().max(100).optional() }).parse(req.query)
    const items = await listAdminOrders(input.status, input.q)
    res.json({ success: true, data: { items } })
  }) satisfies RequestHandler,
  adminUpdate: (async (req, res) => {
    const input = orderStatusSchema.parse(req.body)
    const order = await updateAdminOrder(routeParam(req, 'id'), input.status as OrderStatus)
    res.json({ success: true, data: { order } })
  }) satisfies RequestHandler,
  adminRecordCod: (async (req, res) => {
    const order = await prisma.order.findUnique({ where: { id: routeParam(req, 'id') }, include: { payment: true } })
    if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
    if (order.paymentMethod !== 'COD' || order.status !== OrderStatus.DELIVERED) throw new HttpError(409, 'Chỉ ghi nhận COD sau khi đơn đã giao thành công.', 'COD_NOT_COLLECTABLE')
    await prisma.$transaction([
      prisma.order.update({ where: { id: order.id }, data: { paymentStatus: 'PAID', paidAt: new Date() } }),
      prisma.payment.update({ where: { orderId: order.id }, data: { status: 'PAID', paidAt: new Date() } }),
    ])
    res.json({ success: true, data: { collected: true } })
  }) satisfies RequestHandler,
}
