import type { RequestHandler } from 'express'
import { routeParam } from '../../lib/route-param.js'
import { reviewInputSchema } from './review.schemas.js'
import { getMyBookReview, listAllReviews, listBookReviews, removeReview, upsertBookReview } from './review.service.js'

export const reviewController = {
  list: (async (req, res) => { const items = await listBookReviews(routeParam(req, 'bookId')); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  mine: (async (req, res) => { const result = await getMyBookReview(routeParam(req, 'bookId'), req.user!.id); res.json({ success: true, data: result }) }) satisfies RequestHandler,
  upsert: (async (req, res) => { const input = reviewInputSchema.parse(req.body); const review = await upsertBookReview(routeParam(req, 'bookId'), req.user!.id, input); res.json({ success: true, data: { review } }) }) satisfies RequestHandler,
  adminList: (async (_req, res) => { const items = await listAllReviews(); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  remove: (async (req, res) => { await removeReview(routeParam(req, 'id')); res.json({ success: true, data: { deleted: true } }) }) satisfies RequestHandler,
}
