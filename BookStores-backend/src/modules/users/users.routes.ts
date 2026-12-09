import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { usersController } from './users.controller.js'

const router = Router()
router.use(verifyToken)
router.get('/admin', requireAdmin, usersController.adminList)
router.patch('/admin/:id', requireAdmin, usersController.adminUpdate)
router.get('/me', usersController.me)
router.patch('/me', usersController.updateProfile)
router.post('/addresses', usersController.addAddress)
router.patch('/addresses/:id', usersController.updateAddress)
router.delete('/addresses/:id', usersController.deleteAddress)
export default router
