import type { RequestHandler } from 'express'
import { z } from 'zod'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { routeParam } from '../../lib/route-param.js'
import { updateAdminOrder } from '../orders/orders.service.js'
import { activeInputSchema, adminBookSchema, adminOrderSchema, bookListQuerySchema, categorySchema, changePasswordSchema, customerCreateSchema, customerQuerySchema, customerUpdateSchema, editorialSchema, orderListQuerySchema, orderNoteSchema, reorderCategoriesSchema, retryShipmentSchema, settingsSchema, statusInputSchema, testEmailSchema } from './admin.schemas.js'
import { adjustBookStock, changeAdminPassword, createAdminBook, createAdminCustomer, createAdminOrder, deleteAdminBook, getAdminCustomer, getAdminOrder, getAdminSettings, getDashboard, listAdminBooks, listAdminCategories, listAdminCustomers, listAdminOrders, saveAdminSettings, setAdminCustomerStatus, syncGhnOrderStatus, retryOrderShipment, updateAdminBook, updateAdminCustomer } from './admin.service.js'
import { slugify } from '../catalog/catalog.service.js'
import { env, hasEmailConfig } from '../../config/env.js'
import { sendTestEmail } from '../../services/email.service.js'

export const adminController = {
  dashboard: (async (req, res) => {
    const period = (req.query.period === '30d' || req.query.period === 'year' ? req.query.period : '7d') as '7d' | '30d' | 'year'
    res.json({ success: true, data: await getDashboard(period) })
  }) satisfies RequestHandler,
  books: (async (req, res) => { const query = bookListQuerySchema.parse(req.query); res.json({ success: true, data: await listAdminBooks(query) }) }) satisfies RequestHandler,
  bookDetail: (async (req, res) => {
    const book = await prisma.book.findUnique({ where: { id: routeParam(req, 'id') }, include: { category: true } })
    if (!book) throw new HttpError(404, 'Không tìm thấy sách.', 'BOOK_NOT_FOUND')
    res.json({ success: true, data: { book } })
  }) satisfies RequestHandler,
  createBook: (async (req, res) => {
    const input = adminBookSchema.parse(req.body)
    if (!await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } })) throw new HttpError(400, 'Thể loại không tồn tại.', 'INVALID_CATEGORY')
    const book = await createAdminBook(input as unknown as Record<string, unknown>)
    res.status(201).json({ success: true, data: { book } })
  }) satisfies RequestHandler,
  updateBook: (async (req, res) => {
    const input = adminBookSchema.partial().parse(req.body)
    if (input.categoryId && !await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } })) throw new HttpError(400, 'Thể loại không tồn tại.', 'INVALID_CATEGORY')
    const book = await updateAdminBook(routeParam(req, 'id'), input as Record<string, unknown>)
    res.json({ success: true, data: { book } })
  }) satisfies RequestHandler,
  stock: (async (req, res) => {
    const input = zStock.parse(req.body)
    const book = await adjustBookStock(routeParam(req, 'id'), input.stock)
    res.json({ success: true, data: { book } })
  }) satisfies RequestHandler,
  deleteBook: (async (req, res) => { await deleteAdminBook(routeParam(req, 'id')); res.json({ success: true, data: { archived: true } }) }) satisfies RequestHandler,
  orders: (async (req, res) => { const query = orderListQuerySchema.parse(req.query); res.json({ success: true, data: await listAdminOrders(query) }) }) satisfies RequestHandler,
  createOrder: (async (req, res) => { const input = adminOrderSchema.parse(req.body); res.status(201).json({ success: true, data: { order: await createAdminOrder(input, req.ip || '127.0.0.1') } }) }) satisfies RequestHandler,
  orderDetail: (async (req, res) => { res.json({ success: true, data: { order: await getAdminOrder(routeParam(req, 'id')) } }) }) satisfies RequestHandler,
  syncGhnOrder: (async (req, res) => { res.json({ success: true, data: await syncGhnOrderStatus(routeParam(req, 'id')) }) }) satisfies RequestHandler,
  retryOrderShipment: (async (req, res) => { const input = retryShipmentSchema.parse(req.body ?? {}); res.json({ success: true, data: await retryOrderShipment(routeParam(req, 'id'), input) }) }) satisfies RequestHandler,
  syncShippingOrder: (async (req, res) => { res.json({ success: true, data: await syncGhnOrderStatus(routeParam(req, 'id')) }) }) satisfies RequestHandler,
  orderStatus: (async (req, res) => { const input = statusInputSchema.parse(req.body); const orderId = routeParam(req, 'id'); await updateAdminOrder(orderId, input.status, req.user!.fullName, input.reason, input.manualTrackingCode); res.json({ success: true, data: { order: await getAdminOrder(orderId) } }) }) satisfies RequestHandler,
  orderNote: (async (req, res) => {
    const input = orderNoteSchema.parse(req.body)
    const orderId = routeParam(req, 'id')
    if (!await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } })) throw new HttpError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND')
    const note = await prisma.orderNote.create({ data: { orderId, authorName: req.user!.fullName, content: input.content } })
    res.status(201).json({ success: true, data: { note } })
  }) satisfies RequestHandler,
  customers: (async (req, res) => { const query = customerQuerySchema.parse(req.query); res.json({ success: true, data: await listAdminCustomers(query) }) }) satisfies RequestHandler,
  createCustomer: (async (req, res) => { const input = customerCreateSchema.parse(req.body); const user = await createAdminCustomer(input); res.status(201).json({ success: true, data: { user } }) }) satisfies RequestHandler,
  customerDetail: (async (req, res) => { res.json({ success: true, data: await getAdminCustomer(routeParam(req, 'id')) }) }) satisfies RequestHandler,
  updateCustomer: (async (req, res) => { const input = customerUpdateSchema.parse(req.body); const user = await updateAdminCustomer(routeParam(req, 'id'), input); res.json({ success: true, data: { user } }) }) satisfies RequestHandler,
  customerStatus: (async (req, res) => { const input = activeInputSchema.parse(req.body); const user = await setAdminCustomerStatus(routeParam(req, 'id'), input.isActive); res.json({ success: true, data: { user } }) }) satisfies RequestHandler,
  categories: (async (_req, res) => { res.json({ success: true, data: await listAdminCategories() }) }) satisfies RequestHandler,
  createCategory: (async (req, res) => { const input = categorySchema.parse(req.body); const category = await prisma.category.create({ data: { ...input, slug: input.slug || slugify(input.name), summary: input.summary ?? null, description: input.description ?? null } }); res.status(201).json({ success: true, data: { category } }) }) satisfies RequestHandler,
  updateCategory: (async (req, res) => { const input = categorySchema.partial().parse(req.body); const category = await prisma.category.update({ where: { id: routeParam(req, 'id') }, data: { ...input, ...(input.name && !input.slug ? { slug: slugify(input.name) } : {}) } }); res.json({ success: true, data: { category } }) }) satisfies RequestHandler,
  deleteCategory: (async (req, res) => {
    const id = routeParam(req, 'id')
    const category = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { books: true } } } })
    if (!category) throw new HttpError(404, 'Không tìm thấy thể loại.', 'CATEGORY_NOT_FOUND')
    if (category._count.books) throw new HttpError(409, 'Thể loại đang có sách và không thể xóa an toàn.', 'CATEGORY_HAS_BOOKS')
    await prisma.category.delete({ where: { id } }); res.json({ success: true, data: { deleted: true } })
  }) satisfies RequestHandler,
  categoryDetail: (async (req, res) => {
    const category = await prisma.category.findUnique({ where: { id: routeParam(req, 'id') }, include: { _count: { select: { books: true } } } })
    if (!category) throw new HttpError(404, 'Không tìm thấy thể loại.', 'CATEGORY_NOT_FOUND')
    res.json({ success: true, data: { category } })
  }) satisfies RequestHandler,
  reorderCategories: (async (req, res) => {
    const input = reorderCategoriesSchema.parse(req.body)
    await prisma.$transaction(input.categoryIds.map((id, index) => prisma.category.update({ where: { id }, data: { sortOrder: index } })))
    res.json({ success: true, data: { updated: input.categoryIds.length } })
  }) satisfies RequestHandler,
  editorial: (async (_req, res) => { const items = await prisma.editorialPost.findMany({ orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }] }); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  editorialDetail: (async (req, res) => {
    const post = await prisma.editorialPost.findUnique({ where: { id: routeParam(req, 'id') } })
    if (!post) throw new HttpError(404, 'Không tìm thấy bài viết.', 'EDITORIAL_NOT_FOUND')
    res.json({ success: true, data: { post } })
  }) satisfies RequestHandler,
  createEditorial: (async (req, res) => { const input = editorialSchema.parse(req.body); const post = await prisma.editorialPost.create({ data: input }); res.status(201).json({ success: true, data: { post } }) }) satisfies RequestHandler,
  updateEditorial: (async (req, res) => { const input = editorialSchema.partial().parse(req.body); const post = await prisma.editorialPost.update({ where: { id: routeParam(req, 'id') }, data: input }); res.json({ success: true, data: { post } }) }) satisfies RequestHandler,
  deleteEditorial: (async (req, res) => { await prisma.editorialPost.delete({ where: { id: routeParam(req, 'id') } }); res.json({ success: true, data: { deleted: true } }) }) satisfies RequestHandler,
  settings: (async (_req, res) => { res.json({ success: true, data: { settings: await getAdminSettings(), emailConfig: { configured: hasEmailConfig(), user: env.SMTP_USER, from: env.EMAIL_FROM } } }) }) satisfies RequestHandler,
  updateSettings: (async (req, res) => {
    const { settings } = settingsSchema.parse(req.body)
    res.json({ success: true, data: { settings: await saveAdminSettings(settings) } })
  }) satisfies RequestHandler,
  testEmail: (async (req, res) => { const input = testEmailSchema.parse(req.body); await sendTestEmail(input.toEmail); res.json({ success: true, data: { sent: true } }) }) satisfies RequestHandler,
  changePassword: (async (req, res) => { const input = changePasswordSchema.parse(req.body); await changeAdminPassword(req.user!.id, input.currentPassword, input.newPassword); res.json({ success: true, data: { changed: true } }) }) satisfies RequestHandler,
}

const zStock = z.object({ stock: z.number().int().min(0).max(1_000_000) })
