import { createHash, randomBytes } from 'node:crypto'
import type { RequestHandler } from 'express'
import { OAuth2Client } from 'google-auth-library'
import bcrypt from 'bcryptjs'
import { env } from '../../config/env.js'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { Prisma } from '../../generated/prisma/client.js'
import { sendPasswordResetEmail } from '../../services/resend.service.js'
import { clearSessionCookies, createSession, getClientApp, getSessionCookieNames, publicUser, refreshSession, revokeSession } from '../../middleware/verify-token.js'
import { changePasswordSchema, googleSchema, loginSchema, registerSchema, resetPasswordSchema, resetRequestSchema } from './auth.schemas.js'

const googleClient = new OAuth2Client()

export const authController = {
  register: (async (req, res) => {
    if (getClientApp(req) === 'admin') throw new HttpError(403, 'Không thể đăng ký từ cổng quản trị.', 'ADMIN_REGISTRATION_DISABLED')
    const input = registerSchema.parse(req.body)
    const [existing, phoneOwner] = await Promise.all([
      prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
      input.phone ? prisma.user.findFirst({ where: { phone: input.phone }, select: { id: true } }) : Promise.resolve(null),
    ])
    if (existing) throw new HttpError(409, 'Email này đã được đăng ký.', 'EMAIL_EXISTS')
    if (phoneOwner) throw new HttpError(409, 'Số điện thoại này đã được đăng ký.', 'PHONE_EXISTS')
    let user
    try {
      user = await prisma.user.create({ data: { email: input.email, fullName: input.fullName, phone: input.phone ?? null, passwordHash: await bcrypt.hash(input.password, 12) } })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = error.meta?.target
        const fields = Array.isArray(target) ? target : [String(target ?? '')]
        if (fields.some((field) => field.toLowerCase().includes('phone'))) throw new HttpError(409, 'Số điện thoại này đã được đăng ký.', 'PHONE_EXISTS')
        if (fields.some((field) => field.toLowerCase().includes('email'))) throw new HttpError(409, 'Email này đã được đăng ký.', 'EMAIL_EXISTS')
      }
      throw error
    }
    await createSession(req, res, user.id)
    res.status(201).json({ success: true, data: { user: publicUser(user) } })
  }) satisfies RequestHandler,

  login: (async (req, res) => {
    const input = loginSchema.parse(req.body)
    let user
    if (input.identifier.includes('@')) user = await prisma.user.findUnique({ where: { email: input.identifier } })
    else {
      const matches = await prisma.user.findMany({ where: { phone: input.identifier }, take: 2 })
      user = matches.length === 1 ? matches[0]! : null
    }
    const valid = user?.passwordHash ? await bcrypt.compare(input.password, user.passwordHash) : false
    if (!user || !valid || !user.isActive) throw new HttpError(401, 'Thông tin đăng nhập hoặc mật khẩu không đúng.', 'INVALID_CREDENTIALS')
    if (getClientApp(req) === 'admin' && user.role !== 'ADMIN') throw new HttpError(403, 'Tài khoản không có quyền truy cập hệ thống quản trị.', 'ADMIN_ACCESS_REQUIRED')
    await createSession(req, res, user.id)
    res.json({ success: true, data: { user: publicUser(user) } })
  }) satisfies RequestHandler,

  google: (async (req, res) => {
    const { credential } = googleSchema.parse(req.body)
    if (!env.GOOGLE_CLIENT_ID) throw new HttpError(503, 'Đăng nhập Google chưa được cấu hình.', 'GOOGLE_NOT_CONFIGURED')
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID })
    const payload = ticket.getPayload()
    if (!payload?.sub || !payload.email || !payload.email_verified) throw new HttpError(401, 'Tài khoản Google chưa xác minh email.', 'INVALID_GOOGLE_ACCOUNT')
    const email = payload.email.toLowerCase()
    let user = await prisma.user.findFirst({ where: { OR: [{ googleSubject: payload.sub }, { email }] } })
    if (user) {
      if (user.googleSubject && user.googleSubject !== payload.sub) throw new HttpError(409, 'Email này đã được liên kết với một tài khoản Google khác.', 'GOOGLE_ACCOUNT_LINK_CONFLICT')
      if (!user.isActive) throw new HttpError(403, 'Tài khoản đã bị khóa.', 'ACCOUNT_DISABLED')
      if (!user.googleSubject) {
        if (user.role === 'ADMIN') throw new HttpError(403, 'Administrator accounts cannot be linked to Google automatically.', 'ADMIN_GOOGLE_LINK_DISABLED')
        const linked = await prisma.user.updateMany({ where: { id: user.id, googleSubject: null }, data: { googleSubject: payload.sub } })
        user = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        if (linked.count !== 1 && user.googleSubject !== payload.sub) throw new HttpError(409, 'Email này đã được liên kết với một tài khoản Google khác.', 'GOOGLE_ACCOUNT_LINK_CONFLICT')
      }
    } else {
      if (getClientApp(req) === 'admin') throw new HttpError(403, 'Tài khoản không có quyền truy cập hệ thống quản trị.', 'ADMIN_ACCESS_REQUIRED')
      user = await prisma.user.create({ data: { email, googleSubject: payload.sub, fullName: payload.name?.slice(0, 120) || 'Bạn đọc mới' } })
    }
    if (getClientApp(req) === 'admin' && user.role !== 'ADMIN') throw new HttpError(403, 'Tài khoản không có quyền truy cập hệ thống quản trị.', 'ADMIN_ACCESS_REQUIRED')
    await createSession(req, res, user.id)
    res.json({ success: true, data: { user: publicUser(user) } })
  }) satisfies RequestHandler,

  refresh: (async (req, res) => {
    const token = req.cookies?.[getSessionCookieNames(req).refresh]
    if (!token) throw new HttpError(401, 'Phiên đăng nhập đã hết hạn hoặc không còn hiệu lực.', 'SESSION_EXPIRED')
    await refreshSession(req, res, token)
    res.json({ success: true, data: { refreshed: true } })
  }) satisfies RequestHandler,

  logout: (async (req, res) => {
    const names = getSessionCookieNames(req)
    try { await revokeSession(req.cookies?.[names.refresh], req.cookies?.[names.access]) }
    finally { clearSessionCookies(req, res) }
    res.json({ success: true, data: { loggedOut: true } })
  }) satisfies RequestHandler,

  requestPasswordReset: (async (req, res) => {
    const { email } = resetRequestSchema.parse(req.body)
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, fullName: true, isActive: true } })
    if (user?.isActive) {
      const rawToken = randomBytes(32).toString('base64url')
      const tokenHash = createHash('sha256').update(rawToken).digest('hex')
      await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60_000) } })
      try { await sendPasswordResetEmail(email, user.fullName, rawToken) }
      catch (error) {
        console.error('Failed to send password reset email', error)
        await prisma.passwordResetToken.deleteMany({ where: { tokenHash, consumedAt: null } })
        if (error instanceof HttpError) throw error
        throw new HttpError(503, 'Không gửi được email đặt lại mật khẩu. Vui lòng thử lại sau.', 'PASSWORD_RESET_EMAIL_FAILED')
      }
    }
    res.json({ success: true, data: { accepted: true }, message: 'Nếu email tồn tại, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.' })
  }) satisfies RequestHandler,

  resetPassword: (async (req, res) => {
    const input = resetPasswordSchema.parse(req.body)
    const tokenHash = createHash('sha256').update(input.token).digest('hex')
    const token = await prisma.passwordResetToken.findUnique({ where: { tokenHash } })
    const now = new Date()
    if (!token || token.consumedAt || token.expiresAt <= now) throw new HttpError(400, 'Liên kết đã hết hạn hoặc không hợp lệ.', 'INVALID_RESET_TOKEN')
    const passwordHash = await bcrypt.hash(input.password, 12)
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: token.id, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } })
      if (claimed.count !== 1) throw new HttpError(400, 'Liên kết đã được sử dụng, hết hạn hoặc không hợp lệ.', 'INVALID_RESET_TOKEN')
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash } })
      await tx.passwordResetToken.deleteMany({ where: { userId: token.userId, id: { not: token.id } } })
      await tx.authSession.updateMany({ where: { userId: token.userId, revokedAt: null }, data: { revokedAt: now } })
    })
    clearSessionCookies(req, res)
    res.json({ success: true, data: { reset: true } })
  }) satisfies RequestHandler,

  changePassword: (async (req, res) => {
    const input = changePasswordSchema.parse(req.body)
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, passwordHash: true } })
    if (!user) throw new HttpError(404, 'Không tìm thấy tài khoản.', 'USER_NOT_FOUND')
    if (!user.passwordHash) throw new HttpError(400, 'Tài khoản đăng nhập bằng Google chưa thiết lập mật khẩu.', 'PASSWORD_NOT_SET')
    if (!await bcrypt.compare(input.currentPassword, user.passwordHash)) throw new HttpError(400, 'Mật khẩu hiện tại không chính xác.', 'INVALID_CURRENT_PASSWORD')

    const passwordHash = await bcrypt.hash(input.newPassword, 12)
    const now = new Date()
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.authSession.updateMany({ where: { userId: user.id, revokedAt: null, ...(req.user!.sessionId ? { id: { not: req.user!.sessionId } } : {}) }, data: { revokedAt: now } }),
    ])
    res.json({ success: true, data: { changed: true }, message: 'Mật khẩu đã được cập nhật.' })
  }) satisfies RequestHandler,
}
