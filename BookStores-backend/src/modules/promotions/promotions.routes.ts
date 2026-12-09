import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { promotionsController } from './promotions.controller.js'

const router = Router()
router.post('/validate', promotionsController.validate)
router.get('/', verifyToken, requireAdmin, promotionsController.list)
router.post('/', verifyToken, requireAdmin, promotionsController.create)
router.patch('/:id', verifyToken, requireAdmin, promotionsController.update)
router.delete('/:id', verifyToken, requireAdmin, promotionsController.archive)
export default router
