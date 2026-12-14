import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { maintenanceModeGuard } from '../settings/maintenance.middleware.js'
import { orderCreationLimiter } from '../../middleware/rate-limit.middleware.js'
import { ordersController } from './orders.controller.js'

const router = Router()
router.post('/', orderCreationLimiter, verifyToken, maintenanceModeGuard, ordersController.create)
router.use(verifyToken)
router.use(maintenanceModeGuard)
router.post('/quote', ordersController.quote)
router.get('/', ordersController.mine)
router.get('/admin/orders', requireAdmin, ordersController.adminList)
router.patch('/admin/orders/:id/status', requireAdmin, ordersController.adminUpdate)
router.post('/admin/orders/:id/cod-collected', requireAdmin, ordersController.adminRecordCod)
router.get('/:id', ordersController.detail)
router.post('/:id/cancel', ordersController.cancel)
export default router
