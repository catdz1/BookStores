import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { authController } from './auth.controller.js'
import { verifyToken } from '../../middleware/verify-token.js'

const router = Router()
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, code: 'RATE_LIMITED', message: 'Quá nhiều lần thử. Vui lòng chờ trước khi thử lại.' } })
const refreshLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, code: 'RATE_LIMITED', message: 'Phiên đăng nhập đang được làm mới quá thường xuyên.' } })
const resetLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false })

router.post('/register', loginLimiter, authController.register)
router.post('/login', loginLimiter, authController.login)
router.post('/google', loginLimiter, authController.google)
router.post('/refresh', refreshLimiter, authController.refresh)
router.post('/logout', authController.logout)
router.post('/password-reset', resetLimiter, authController.requestPasswordReset)
router.put('/password-reset', resetLimiter, authController.resetPassword)
router.patch('/change-password', verifyToken, authController.changePassword)

export default router
