import type { RequestHandler } from 'express'
import { z } from 'zod'
import { getCart, removeCartItem, setCartItem, syncCart } from './cart.service.js'
import { syncCartSchema } from './cart.schemas.js'
import { routeParam } from '../../lib/route-param.js'

export const cartController = {
  get: (async (req, res) => { res.json({ success: true, data: { cart: await getCart(req.user!.id) } }) }) satisfies RequestHandler,
  sync: (async (req, res) => { const input = syncCartSchema.parse(req.body); res.json({ success: true, data: { cart: await syncCart(req.user!.id, input.items) } }) }) satisfies RequestHandler,
  set: (async (req, res) => { const { quantity } = z.object({ quantity: z.number().int().min(0).max(99) }).parse(req.body); res.json({ success: true, data: { cart: await setCartItem(req.user!.id, routeParam(req, 'bookId'), quantity) } }) }) satisfies RequestHandler,
  remove: (async (req, res) => { res.json({ success: true, data: { cart: await removeCartItem(req.user!.id, routeParam(req, 'bookId')) } }) }) satisfies RequestHandler,
}
