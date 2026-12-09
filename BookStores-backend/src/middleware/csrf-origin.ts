import type { RequestHandler } from 'express'
import { env } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

export const verifyRequestOrigin: RequestHandler = (req, _res, next) => {
  if (safeMethods.has(req.method) || req.path === '/payments/payos/webhook') return next()
  const origin = req.get('origin')
  if (!origin || !env.CORS_ORIGINS.includes(origin)) return next(new HttpError(403, 'Nguồn yêu cầu không được phép.', 'INVALID_ORIGIN'))
  next()
}
