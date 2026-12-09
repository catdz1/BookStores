import { Router } from 'express'
import { verifyToken } from '../../middleware/verify-token.js'
import { maintenanceModeGuard } from '../settings/maintenance.middleware.js'
import { cartController } from './cart.controller.js'

const router = Router()
router.use(verifyToken)
router.use(maintenanceModeGuard)
router.get('/', cartController.get)
router.post('/sync', cartController.sync)
router.put('/items/:bookId', cartController.set)
router.delete('/items/:bookId', cartController.remove)
export default router
