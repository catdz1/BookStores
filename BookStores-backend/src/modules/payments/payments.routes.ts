import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { paymentsController } from './payments.controller.js'

const router = Router()
const vnpayCallbackLimit = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false })
router.get('/vnpay/return', vnpayCallbackLimit, paymentsController.vnpayReturn)
router.get('/vnpay/ipn', vnpayCallbackLimit, paymentsController.vnpayIpn)
export default router
