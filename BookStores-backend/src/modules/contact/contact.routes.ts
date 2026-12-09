import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { contactController } from './contact.controller.js'

const router = Router()
router.post('/', contactController.submit)
router.get('/admin', verifyToken, requireAdmin, contactController.adminList)
export default router
