import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { catalogController } from './catalog.controller.js'

const router = Router()
router.get('/categories', catalogController.categories)
router.get('/featured', catalogController.featured)
router.get('/best-sellers', catalogController.bestSellers)
router.get('/admin', verifyToken, requireAdmin, catalogController.adminList)
router.get('/', catalogController.list)
router.get('/:slug', catalogController.detail)
router.post('/', verifyToken, requireAdmin, catalogController.createBook)
router.patch('/admin/categories/:id', verifyToken, requireAdmin, catalogController.updateCategory)
router.post('/admin/categories', verifyToken, requireAdmin, catalogController.createCategory)
router.patch('/:id', verifyToken, requireAdmin, catalogController.updateBook)
router.patch('/:id/stock', verifyToken, requireAdmin, catalogController.adjustStock)
router.delete('/:id', verifyToken, requireAdmin, catalogController.archiveBook)
export default router
