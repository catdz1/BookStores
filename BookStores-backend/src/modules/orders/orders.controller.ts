import type { RequestHandler } from 'express'
import { OrderStatus } from '../../generated/prisma/client.js'
import { z } from 'zod'
import { HttpError } from '../../lib/http-error.js'
import { checkoutSchema, orderStatusSchema, quoteSchema } from './orders.schemas.js'
import { cancelOrder, createOrder, getCheckoutQuote, getCustomerOrder, listAdminOrders, listCustomerOrders, recordCodCollection, updateAdminOrder } from './orders.service.js'
import { routeParam } from '../../lib/route-param.js'

export const ordersController = {
  quote: (async (req, res) => { const input = quoteSchema.parse(req.body); res.json({ success: true, data: await getCheckoutQuote(req.user!.id, input.promotionCode, input) }) }) satisfies RequestHandler,
  create: (async (req, res) => {
    const input = checkoutSchema.parse(req.body)
    const rawKey = req.get('Idempotency-Key')?.trim()
    if (rawKey && rawKey.length > 128) throw new HttpError(400, 'Idempotency-Key must be at most 128 characters.', 'IDEMPOTENCY_KEY_TOO_LONG')
    const { order, replayed } = await createOrder(req.user!.id, input, req.ip || '127.0.0.1', rawKey || undefined)
    res.status(replayed ? 200 : 201).json({ success: true, data: { order } })
  }) satisfies RequestHandler,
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
    const order = await recordCodCollection(routeParam(req, 'id'))
    res.json({ success: true, data: { collected: true, order } })
  }) satisfies RequestHandler,
}
