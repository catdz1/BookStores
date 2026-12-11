import 'dotenv/config'
import { createHmac } from 'node:crypto'
import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  STOREFRONT_ORIGIN: z.string().url().default('http://localhost:5173'),
  ADMIN_ORIGIN: z.string().url().default('http://localhost:5174'),
  CORS_ORIGINS: z.string().default(''),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must contain at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must contain at least 32 characters').optional(),
  GOOGLE_CLIENT_ID: z.string().optional().or(z.literal('')),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().default('admin@example.com'),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().optional().or(z.literal('')),
  PAYOS_CLIENT_ID: z.string().optional().or(z.literal('')),
  PAYOS_API_KEY: z.string().optional().or(z.literal('')),
  PAYOS_CHECKSUM_KEY: z.string().optional().or(z.literal('')),
  PAYOS_WEBHOOK_URL: z.string().url().default('http://localhost:4000/api/v1/payments/payos/webhook'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().or(z.literal('')),
  CLOUDINARY_API_KEY: z.string().optional().or(z.literal('')),
  CLOUDINARY_API_SECRET: z.string().optional().or(z.literal('')),
  RESEND_API_KEY: z.string().optional().or(z.literal('')),
  EMAIL_FROM: z.string().default('BookStores <no-reply@example.com>'),
  SHIPPING_FEE_VND: z.coerce.number().int().nonnegative().default(30_000),
  FREE_SHIPPING_THRESHOLD_VND: z.coerce.number().int().nonnegative().default(500_000),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  const errors = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n')
  throw new Error(`Invalid environment configuration:\n${errors}`)
}

if (parsed.data.NODE_ENV === 'production' && (!parsed.data.JWT_REFRESH_SECRET || parsed.data.JWT_REFRESH_SECRET === parsed.data.JWT_ACCESS_SECRET)) {
  throw new Error('Production requires a distinct JWT_REFRESH_SECRET with at least 32 characters')
}

const storefrontOrigin = new URL(parsed.data.STOREFRONT_ORIGIN).origin
const adminOrigin = new URL(parsed.data.ADMIN_ORIGIN).origin
if (storefrontOrigin === adminOrigin) throw new Error('ADMIN_ORIGIN and STOREFRONT_ORIGIN must be different origins')
const corsOrigins = [...new Set([
  storefrontOrigin,
  adminOrigin,
  ...parsed.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean).map((origin) => new URL(origin).origin),
])]
if (corsOrigins.length === 0) throw new Error('CORS_ORIGINS must contain at least one explicit origin')

export const env = {
  ...parsed.data,
  COOKIE_SECURE: parsed.data.COOKIE_SECURE === undefined ? parsed.data.NODE_ENV === 'production' : parsed.data.COOKIE_SECURE === 'true',
  STOREFRONT_ORIGIN: storefrontOrigin,
  ADMIN_ORIGIN: adminOrigin,
  CORS_ORIGINS: corsOrigins,
  JWT_REFRESH_SECRET: parsed.data.JWT_REFRESH_SECRET || createHmac('sha256', parsed.data.JWT_ACCESS_SECRET).update('bookstores-refresh-token-v1').digest('hex'),
  GOOGLE_CLIENT_ID: parsed.data.GOOGLE_CLIENT_ID || undefined,
  PAYOS_CLIENT_ID: parsed.data.PAYOS_CLIENT_ID || undefined,
  PAYOS_API_KEY: parsed.data.PAYOS_API_KEY || undefined,
  PAYOS_CHECKSUM_KEY: parsed.data.PAYOS_CHECKSUM_KEY || undefined,
  CLOUDINARY_CLOUD_NAME: parsed.data.CLOUDINARY_CLOUD_NAME || undefined,
  CLOUDINARY_API_KEY: parsed.data.CLOUDINARY_API_KEY || undefined,
  CLOUDINARY_API_SECRET: parsed.data.CLOUDINARY_API_SECRET || undefined,
  RESEND_API_KEY: parsed.data.RESEND_API_KEY || undefined,
} as const

export function hasPayosConfig() {
  return Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY)
}

export function hasCloudinaryConfig() {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET)
}
