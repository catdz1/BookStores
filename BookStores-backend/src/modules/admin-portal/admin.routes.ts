import { Router } from 'express'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { adminTestEmailLimiter } from '../../middleware/rate-limit.middleware.js'
import { adminController } from './admin.controller.js'

const router = Router()
router.use(verifyToken, requireAdmin)

router.get('/dashboard', adminController.dashboard)

router.get('/books', adminController.books)
router.post('/books', adminController.createBook)
router.get('/books/:id', adminController.bookDetail)
router.put('/books/:id', adminController.updateBook)
router.patch('/books/:id', adminController.updateBook)
router.patch('/books/:id/stock', adminController.stock)
router.delete('/books/:id', adminController.deleteBook)

router.get('/orders', adminController.orders)
router.post('/orders', adminController.createOrder)
router.post('/orders/:id/sync-shipping', adminController.syncShippingOrder)
router.post('/orders/:id/retry-shipment', adminController.retryOrderShipment)
router.post('/orders/:id/sync-ghn', adminController.syncGhnOrder)
router.get('/orders/:id', adminController.orderDetail)
router.patch('/orders/:id/status', adminController.orderStatus)
router.post('/orders/:id/notes', adminController.orderNote)

router.get('/customers', adminController.customers)
router.post('/customers', adminController.createCustomer)
router.get('/customers/:id', adminController.customerDetail)
router.put('/customers/:id', adminController.updateCustomer)
router.patch('/customers/:id/status', adminController.customerStatus)

router.get('/categories', adminController.categories)
router.post('/categories', adminController.createCategory)
router.patch('/categories/reorder', adminController.reorderCategories)
router.get('/categories/:id', adminController.categoryDetail)
router.put('/categories/:id', adminController.updateCategory)
router.patch('/categories/:id', adminController.updateCategory)
router.delete('/categories/:id', adminController.deleteCategory)

router.get('/editorial', adminController.editorial)
router.post('/editorial', adminController.createEditorial)
router.get('/editorial/:id', adminController.editorialDetail)
router.put('/editorial/:id', adminController.updateEditorial)
router.patch('/editorial/:id', adminController.updateEditorial)
router.delete('/editorial/:id', adminController.deleteEditorial)

router.get('/settings', adminController.settings)
router.put('/settings', adminController.updateSettings)
router.post('/settings/test-email', adminTestEmailLimiter, adminController.testEmail)
router.put('/settings/password', adminController.changePassword)

export default router
