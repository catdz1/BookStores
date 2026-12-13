import { Router } from 'express'
import { shippingOptionsQuerySchema } from '../orders/orders.schemas.js'
import { getShippingOptions } from '../../services/shipping.service.js'

const router = Router()
router.get('/options', async (req, res, next) => {
  try {
    const query = shippingOptionsQuerySchema.parse(req.query)
    res.json({ success: true, data: { items: await getShippingOptions(query.province, query.subtotalVnd) } })
  } catch (error) { next(error) }
})
export default router
