import rateLimit from 'express-rate-limit'
import { env } from '../config/env.js'

type RateLimitOptions = {
  windowMs: number
  limit: number
  message: string
}

type RuntimeOptions = {
  nodeEnv?: string
  enableInTest?: boolean
}

export function createApiRateLimiter(
  options: RateLimitOptions,
  runtime: RuntimeOptions = {},
) {
  const nodeEnv = runtime.nodeEnv ?? env.NODE_ENV
  const enableInTest = runtime.enableInTest ?? env.RATE_LIMIT_TESTS
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, code: 'RATE_LIMITED', message: options.message },
    skip: () => nodeEnv === 'test' && !enableInTest,
  })
}

export const apiRateLimiter = createApiRateLimiter({
  windowMs: 60_000,
  limit: 180,
  message: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.',
})

export const sensitiveAuthLimiter = createApiRateLimiter({
  windowMs: 15 * 60_000,
  limit: 10,
  message: 'Bạn đã thử xác thực quá nhiều lần. Vui lòng thử lại sau 15 phút.',
})

export const authRefreshLimiter = createApiRateLimiter({
  windowMs: 15 * 60_000,
  limit: 10,
  message: 'Phiên đăng nhập đang được làm mới quá thường xuyên. Vui lòng thử lại sau.',
})

export const orderCreationLimiter = createApiRateLimiter({
  windowMs: 10 * 60_000,
  limit: 15,
  message: 'Bạn đã tạo quá nhiều đơn hàng. Vui lòng thử lại sau 10 phút.',
})

export const adminTestEmailLimiter = createApiRateLimiter({
  windowMs: 15 * 60_000,
  limit: 10,
  message: 'Bạn đã gửi quá nhiều email thử nghiệm. Vui lòng thử lại sau 15 phút.',
})
