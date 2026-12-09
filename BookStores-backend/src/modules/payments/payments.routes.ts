import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { paymentsController } from './payments.controller.js'
import { verifyToken } from '../../middleware/verify-token.js'

const router = Router()
router.get('/payos/:orderCode/status', verifyToken, paymentsController.status)
router.post('/payos/webhook', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }), paymentsController.payosWebhook)
export default router
