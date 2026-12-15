import 'dotenv/config'
import { createHmac } from 'node:crypto'
import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  PORT: z.coerce.number().int().positive().default(4000),
  RATE_LIMIT_TESTS: z.enum(['true', 'false']).default('false'),
  GHN_API_BASE_URL: z.string().url().default('https://dev-online-gateway.ghn.vn/shiip/public-api'),
  GHN_API_TOKEN: z.string().trim().optional().or(z.literal('')),
  GHN_SHOP_ID: z.preprocess((value) => value === '' ? undefined : value, z.coerce.number().int().positive().optional()),
  LALAMOVE_API_BASE_URL: z.string().url().default('https://rest.sandbox.lalamove.com/v3'),
  LALAMOVE_API_KEY: z.string().trim().optional().or(z.literal('')),
  LALAMOVE_API_SECRET: z.string().optional().or(z.literal('')),
  LALAMOVE_MARKET: z.string().trim().min(2).default('VN'),
  AHAMOVE_API_BASE_URL: z.string().url().default('https://partner-apistg.ahamove.com/v3'),
  AHAMOVE_API_KEY: z.string().trim().optional().or(z.literal('')),
  AHAMOVE_SHOP_MOBILE: z.string().trim().optional().or(z.literal('')),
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
  VNPAY_TMN_CODE: z.string().optional().or(z.literal('')),
  VNPAY_HASH_SECRET: z.string().optional().or(z.literal('')),
  VNPAY_URL: z.string().url().default('https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html'),
  VNPAY_RETURN_URL: z.string().url().default('http://localhost:5173/payment/vnpay-return'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().or(z.literal('')),
  CLOUDINARY_API_KEY: z.string().optional().or(z.literal('')),
  CLOUDINARY_API_SECRET: z.string().optional().or(z.literal('')),
  SMTP_HOST: z.string().trim().min(1).default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_USER: z.string().trim().email().optional().or(z.literal('')),
  SMTP_PASS: z.string().optional().or(z.literal('')),
  EMAIL_FROM: z.string().trim().optional().or(z.literal('')),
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
  RATE_LIMIT_TESTS: parsed.data.RATE_LIMIT_TESTS === 'true',
  STOREFRONT_ORIGIN: storefrontOrigin,
  ADMIN_ORIGIN: adminOrigin,
  CORS_ORIGINS: corsOrigins,
  JWT_REFRESH_SECRET: parsed.data.JWT_REFRESH_SECRET || createHmac('sha256', parsed.data.JWT_ACCESS_SECRET).update('bookstores-refresh-token-v1').digest('hex'),
  GOOGLE_CLIENT_ID: parsed.data.GOOGLE_CLIENT_ID || undefined,
  VNPAY_TMN_CODE: parsed.data.VNPAY_TMN_CODE || undefined,
  VNPAY_HASH_SECRET: parsed.data.VNPAY_HASH_SECRET || undefined,
  CLOUDINARY_CLOUD_NAME: parsed.data.CLOUDINARY_CLOUD_NAME || undefined,
  CLOUDINARY_API_KEY: parsed.data.CLOUDINARY_API_KEY || undefined,
  CLOUDINARY_API_SECRET: parsed.data.CLOUDINARY_API_SECRET || undefined,
  SMTP_USER: parsed.data.SMTP_USER || undefined,
  SMTP_PASS: parsed.data.SMTP_PASS || undefined,
  EMAIL_FROM: parsed.data.EMAIL_FROM || (parsed.data.SMTP_USER ? `BookStores <${parsed.data.SMTP_USER}>` : 'BookStores <no-reply@example.com>'),
  GHN_API_TOKEN: parsed.data.GHN_API_TOKEN || undefined,
  LALAMOVE_API_KEY: parsed.data.LALAMOVE_API_KEY || undefined,
  LALAMOVE_API_SECRET: parsed.data.LALAMOVE_API_SECRET || undefined,
  AHAMOVE_API_KEY: parsed.data.AHAMOVE_API_KEY || undefined,
  AHAMOVE_SHOP_MOBILE: parsed.data.AHAMOVE_SHOP_MOBILE || undefined,
} as const

export function hasVnpayConfig() {
  return Boolean(env.VNPAY_TMN_CODE && env.VNPAY_HASH_SECRET)
}

export function hasCloudinaryConfig() {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET)
}

export function hasEmailConfig() {
  return Boolean(env.SMTP_USER && env.SMTP_PASS)
}
