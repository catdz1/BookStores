import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { createCorsOptions } from './lib/cors-options.js'
import { checkDatabaseHealth } from './lib/database-health.js'
import { prisma } from './lib/prisma.js'
import { errorHandler } from './middleware/error-handler.js'
import { verifyRequestOrigin } from './middleware/csrf-origin.js'
import { apiRateLimiter } from './middleware/rate-limit.middleware.js'
import authRoutes from './modules/auth/auth.routes.js'
import usersRoutes from './modules/users/users.routes.js'
import catalogRoutes from './modules/catalog/catalog.routes.js'
import promotionsRoutes from './modules/promotions/promotions.routes.js'
import uploadsRoutes from './modules/uploads/uploads.routes.js'
import cartRoutes from './modules/cart/cart.routes.js'
import ordersRoutes from './modules/orders/orders.routes.js'
import paymentsRoutes from './modules/payments/payments.routes.js'
import reviewsRoutes from './modules/reviews/review.routes.js'
import contactRoutes from './modules/contact/contact.routes.js'
import wishlistRoutes from './modules/wishlist/wishlist.routes.js'
import newsletterRoutes from './modules/newsletter/newsletter.routes.js'
import editorialRoutes from './modules/editorial/editorial.routes.js'
import adminRoutes from './modules/admin-portal/admin.routes.js'
import settingsRoutes from './modules/settings/public-settings.routes.js'
import shippingRoutes from './modules/shipping/shipping.routes.js'

export const app = express()

app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(helmet())
app.use(cors(createCorsOptions(env.CORS_ORIGINS)))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb' }))
app.use(cookieParser())
app.use(apiRateLimiter)
app.use('/api/v1', verifyRequestOrigin)

app.get('/api/v1/health', async (_req, res) => {
  const database = await checkDatabaseHealth(() => prisma.$queryRaw`SELECT 1`)
  res.status(database.database === 'up' ? 200 : 503).json({ success: database.database === 'up', data: { ...database, service: 'bookstores-api', time: new Date().toISOString() } })
})

app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/users', usersRoutes)
app.use('/api/v1/catalog', catalogRoutes)
app.use('/api/v1/books', catalogRoutes)
app.use('/api/v1/promotions', promotionsRoutes)
app.use('/api/v1/uploads', uploadsRoutes)
app.use('/api/v1/cart', cartRoutes)
app.use('/api/v1/orders', ordersRoutes)
app.use('/api/v1/payments', paymentsRoutes)
app.use('/api/v1/reviews', reviewsRoutes)
app.use('/api/v1/contact', contactRoutes)
app.use('/api/v1/wishlist', wishlistRoutes)
app.use('/api/v1/newsletter', newsletterRoutes)
app.use('/api/v1/editorial', editorialRoutes)
app.use('/api/v1/settings', settingsRoutes)
app.use('/api/v1/shipping', shippingRoutes)
app.use('/api/v1/admin', adminRoutes)

app.use((_req, res) => {
  res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Không tìm thấy tài nguyên.' })
})

app.use(errorHandler)
