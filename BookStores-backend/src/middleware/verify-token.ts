import { createHash, randomBytes } from 'node:crypto'
import type { Request, RequestHandler, Response } from 'express'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { UserRole } from '../generated/prisma/client.js'
import { env } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'
import { prisma } from '../lib/prisma.js'
import { isTokenVersionCurrent } from '../modules/auth/auth-security.js'

export type ClientApp = 'storefront' | 'admin'
export function getClientApp(req: Request): ClientApp {
  const requestedApp = req.get('x-client-app')?.trim().toLowerCase()
  const origin = req.get('origin')
  if (origin) {
    try {
      const normalizedOrigin = new URL(origin).origin
      if (env.CORS_ORIGINS.includes(normalizedOrigin)) {
        if (normalizedOrigin === env.ADMIN_ORIGIN) return 'admin'
        if (normalizedOrigin === env.STOREFRONT_ORIGIN) return 'storefront'
      }
    } catch { /* fall through to the validated client header or the storefront default */ }
  }
  if (requestedApp === 'admin' || requestedApp === 'storefront') return requestedApp
  return 'storefront'
}

export function getSessionCookieNames(req: Request) {
  return getClientApp(req) === 'admin'
    ? { access: 'admin_access_token', refresh: 'admin_refresh_token' }
    : { access: 'store_access_token', refresh: 'store_refresh_token' }
}

const ACCESS_TTL = '15m'
const REFRESH_TTL_MS = 24 * 60 * 60 * 1000
const REFRESH_TTL_SECONDS = 24 * 60 * 60

function cookieOptions() {
  return { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: 'lax' as const, path: '/' }
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function signAccessToken(userId: string, sessionId: string, tokenVersion: number) {
  return jwt.sign({ sub: userId, sid: sessionId, typ: 'access', tv: tokenVersion }, env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TTL as SignOptions['expiresIn'] })
}

function setAccessCookie(res: Response, cookieName: string, userId: string, sessionId: string, tokenVersion: number) {
  res.cookie(cookieName, signAccessToken(userId, sessionId, tokenVersion), cookieOptions())
}

export async function createSession(req: Request, res: Response, userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true } })
  if (!user) throw new HttpError(401, 'Tài khoản không còn hợp lệ.', 'UNAUTHENTICATED')
  const sessionId = randomBytes(24).toString('base64url')
  const refreshToken = jwt.sign({ sub: userId, sid: sessionId, typ: 'refresh', tv: user.tokenVersion }, env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_TTL_SECONDS })
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS)
  await prisma.authSession.create({ data: { id: sessionId, userId, refreshTokenHash: hashToken(refreshToken), expiresAt } })
  const names = getSessionCookieNames(req)
  setAccessCookie(res, names.access, userId, sessionId, user.tokenVersion)
  res.cookie(names.refresh, refreshToken, cookieOptions())
}

export async function refreshSession(req: Request, res: Response, rawRefreshToken: string) {
  let decoded: jwt.JwtPayload
  try {
    const verified = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET)
    if (typeof verified === 'string' || verified.typ !== 'refresh' || typeof verified.sid !== 'string' || typeof verified.sub !== 'string') throw new Error('Invalid refresh claims')
    decoded = verified
  } catch {
    throw new HttpError(401, 'Phiên đăng nhập đã hết hạn hoặc không còn hiệu lực.', 'SESSION_EXPIRED')
  }

  const session = await prisma.authSession.findUnique({
    where: { id: decoded.sid as string },
    include: { user: { select: { id: true, email: true, fullName: true, phone: true, emailVerifiedAt: true, passwordHash: true, isActive: true, role: true, tokenVersion: true } } },
  })
  if (!session || session.revokedAt || session.expiresAt <= new Date() || session.userId !== decoded.sub || session.refreshTokenHash !== hashToken(rawRefreshToken) || !session.user.isActive || !isTokenVersionCurrent(decoded.tv, session.user.tokenVersion) || (getClientApp(req) === 'admin' && session.user.role !== UserRole.ADMIN)) {
    throw new HttpError(401, 'Phiên đăng nhập đã hết hạn hoặc không còn hiệu lực.', 'SESSION_EXPIRED')
  }

  await prisma.authSession.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })
  const names = getSessionCookieNames(req)
  setAccessCookie(res, names.access, session.userId, session.id, session.user.tokenVersion)
  const { id, email, fullName, phone, emailVerifiedAt, passwordHash, role } = session.user
  return { id, email, fullName, phone, emailVerifiedAt, passwordHash, role }
}

export async function revokeSession(rawRefreshToken?: string, rawAccessToken?: string) {
  let sessionId: string | undefined
  if (rawRefreshToken) {
    const session = await prisma.authSession.findUnique({ where: { refreshTokenHash: hashToken(rawRefreshToken) }, select: { id: true, revokedAt: true } })
    if (session && !session.revokedAt) {
      await prisma.authSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } })
      return
    }
  }
  if (rawAccessToken) {
    try {
      const decoded = jwt.verify(rawAccessToken, env.JWT_ACCESS_SECRET, { ignoreExpiration: true })
      if (typeof decoded !== 'string' && decoded.typ === 'access' && typeof decoded.sid === 'string' && typeof decoded.sub === 'string') sessionId = decoded.sid
    } catch { return }
  }
  if (!sessionId) return
  const session = await prisma.authSession.findUnique({ where: { id: sessionId }, select: { id: true, revokedAt: true } })
  if (session && !session.revokedAt) await prisma.authSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } })
}

export function clearSessionCookies(req: Request, res: Response) {
  const options = cookieOptions()
  const names = getSessionCookieNames(req)
  res.clearCookie(names.access, options)
  res.clearCookie(names.refresh, options)
}

export const verifyToken: RequestHandler = async (req, _res, next) => {
  try {
    const names = getSessionCookieNames(req)
    const token = req.cookies?.[names.access]
    if (!token) throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục.', 'UNAUTHENTICATED')
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET)
    if (typeof decoded === 'string' || decoded.typ !== 'access' || !decoded.sub || typeof decoded.sid !== 'string') throw new HttpError(401, 'Phiên đăng nhập không hợp lệ.', 'UNAUTHENTICATED')
    const session = await prisma.authSession.findUnique({
      where: { id: decoded.sid },
      include: { user: { select: { id: true, email: true, role: true, fullName: true, isActive: true, tokenVersion: true } } },
    })
    if (!session || session.revokedAt || session.expiresAt <= new Date() || session.userId !== decoded.sub || !session.user.isActive || !isTokenVersionCurrent(decoded.tv, session.user.tokenVersion)) throw new HttpError(401, 'Phiên đăng nhập không còn hiệu lực.', 'UNAUTHENTICATED')
    req.user = { id: session.user.id, email: session.user.email, role: session.user.role, fullName: session.user.fullName, sessionId: session.id }
    next()
  } catch (error) {
    if (error instanceof HttpError) return next(error)
    return next(new HttpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 'UNAUTHENTICATED'))
  }
}

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user || req.user.role !== UserRole.ADMIN) return next(new HttpError(403, 'Bạn không có quyền thực hiện thao tác này.', 'FORBIDDEN'))
  next()
}

export function publicUser(user: { id: string; email: string; role: UserRole; fullName: string; phone?: string | null; emailVerifiedAt?: Date | null; passwordHash?: string | null }) {
  return { id: user.id, email: user.email, role: user.role, fullName: user.fullName, phone: user.phone ?? null, emailVerifiedAt: user.emailVerifiedAt ?? null, hasPassword: Boolean(user.passwordHash) }
}
