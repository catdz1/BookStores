import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { reviewController } from './review.controller.js'

const router = Router()
router.get('/admin', verifyToken, requireAdmin, reviewController.adminList)
router.delete('/:id', verifyToken, requireAdmin, reviewController.remove)
router.get('/books/:bookId', reviewController.list)
router.get('/mine/:bookId', verifyToken, reviewController.mine)
router.put('/books/:bookId', verifyToken, reviewController.upsert)
export default router
