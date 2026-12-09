import type { RequestHandler } from 'express'
import { DiscountType } from '../../generated/prisma/client.js'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { calculateDiscount } from './promotions.service.js'
import { routeParam } from '../../lib/route-param.js'

const promotionShape = z.object({
  code: z.string().trim().min(3).max(40).transform((value) => value.toUpperCase().replace(/\s+/g, '')),
  description: z.string().trim().max(500).optional().nullable(),
  type: z.nativeEnum(DiscountType),
  value: z.number().int().positive(),
  maxDiscountVnd: z.number().int().positive().optional().nullable(),
  minSubtotalVnd: z.number().int().nonnegative().default(0),
  usageLimit: z.number().int().positive().optional().nullable(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  active: z.boolean().default(true),
})
const createSchema = promotionShape.refine((value) => value.endsAt > value.startsAt, { message: 'Ngày kết thúc phải sau ngày bắt đầu.', path: ['endsAt'] }).refine((value) => value.type !== DiscountType.PERCENT || value.value <= 100, { message: 'Mức giảm phần trăm tối đa là 100%.', path: ['value'] })

export const promotionsController = {
  validate: (async (req, res) => {
    const input = z.object({ code: z.string().trim().min(1).max(40), subtotalVnd: z.number().int().positive() }).parse(req.body)
    const promotion = await prisma.promotion.findUnique({ where: { code: input.code.toUpperCase().replace(/\s+/g, '') } })
    if (!promotion) throw new HttpError(404, 'Mã ưu đãi không hợp lệ.', 'PROMOTION_NOT_FOUND')
    const discountVnd = calculateDiscount(promotion, input.subtotalVnd)
    res.json({ success: true, data: { code: promotion.code, discountVnd, subtotalVnd: input.subtotalVnd } })
  }) satisfies RequestHandler,
  list: (async (_req, res) => { const items = await prisma.promotion.findMany({ orderBy: { createdAt: 'desc' } }); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  create: (async (req, res) => { const input = createSchema.parse(req.body); const promotion = await prisma.promotion.create({ data: input }); res.status(201).json({ success: true, data: { promotion } }) }) satisfies RequestHandler,
  update: (async (req, res) => { const input = promotionShape.partial().parse(req.body); if (input.startsAt && input.endsAt && input.endsAt <= input.startsAt) throw new HttpError(400, 'Ngày kết thúc phải sau ngày bắt đầu.', 'INVALID_PROMOTION_DATES'); const promotion = await prisma.promotion.update({ where: { id: routeParam(req, 'id') }, data: input }); res.json({ success: true, data: { promotion } }) }) satisfies RequestHandler,
  archive: (async (req, res) => { await prisma.promotion.update({ where: { id: routeParam(req, 'id') }, data: { active: false } }); res.json({ success: true, data: { archived: true } }) }) satisfies RequestHandler,
}
