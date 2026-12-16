import { Router } from 'express'
import { authController } from './auth.controller.js'
import { verifyToken } from '../../middleware/verify-token.js'
import { authRefreshLimiter, sensitiveAuthLimiter } from '../../middleware/rate-limit.middleware.js'

const router = Router()

router.post('/register', sensitiveAuthLimiter, authController.register)
router.post('/login', sensitiveAuthLimiter, authController.login)
router.post('/google', sensitiveAuthLimiter, authController.google)
router.post('/google/claim', sensitiveAuthLimiter, authController.claimGoogle)
router.post('/verify-email', sensitiveAuthLimiter, authController.verifyEmail)
router.post('/resend-verification', verifyToken, sensitiveAuthLimiter, authController.resendVerification)
router.post('/set-password', verifyToken, sensitiveAuthLimiter, authController.setPassword)
router.post('/refresh', authRefreshLimiter, authController.refresh)
router.post('/logout', authController.logout)
router.post('/password-reset', sensitiveAuthLimiter, authController.requestPasswordReset)
router.put('/password-reset', sensitiveAuthLimiter, authController.resetPassword)
router.patch('/change-password', verifyToken, authController.changePassword)

export default router
