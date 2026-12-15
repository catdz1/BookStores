import { Router } from 'express'
import { z } from 'zod'
import { getShippingQuotes } from '../../services/shipping.service.js'
import { ghnShippingService } from '../../services/ghn.service.js'

const router = Router()
const positiveId = z.coerce.number().int().positive()
router.get('/locations/provinces', async (_req, res, next) => {
  try {
    res.json({ success: true, data: { items: await ghnShippingService.provinces() } })
  } catch (error) { next(error) }
})
router.get('/locations/districts', async (req, res, next) => {
  try {
    const provinceId = positiveId.parse(req.query.provinceId)
    res.json({ success: true, data: { items: await ghnShippingService.districts(provinceId) } })
  } catch (error) { next(error) }
})
router.get('/locations/wards', async (req, res, next) => {
  try {
    const districtId = positiveId.parse(req.query.districtId)
    res.json({ success: true, data: { items: await ghnShippingService.wards(districtId) } })
  } catch (error) { next(error) }
})
router.get('/quote', async (req, res, next) => {
  try {
    const input = z.object({ recipient: z.string().trim().max(120).optional(), phone: z.string().trim().max(24).optional(), province: z.string().trim().min(1).max(100), provinceId: positiveId.optional(), district: z.string().trim().max(100).optional(), districtId: positiveId.optional(), ward: z.string().trim().max(100).optional(), wardCode: z.string().trim().min(1).max(24).optional(), street: z.string().trim().max(200).optional(), subtotalVnd: z.coerce.number().int().min(0).max(2_147_483_647), quantity: z.coerce.number().int().min(1).max(99) }).parse(req.query)
    const shippingOptions = await getShippingQuotes(input)
    res.json({ success: true, data: { shippingOptions } })
  } catch (error) { next(error) }
})
export default router
