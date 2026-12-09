import { Router } from 'express'
import { verifyToken } from '../../middleware/verify-token.js'
import { wishlistController } from './wishlist.controller.js'

const router = Router()
router.use(verifyToken)
router.get('/', wishlistController.list)
router.post('/toggle', wishlistController.toggle)

export default router
