import { createHash, randomBytes } from 'node:crypto'
import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { OAuth2Client } from 'google-auth-library'
import bcrypt from 'bcryptjs'
import { env } from '../../config/env.js'
import { HttpError } from '../../lib/http-error.js'
import { prisma } from '../../lib/prisma.js'
import { Prisma, UserRole } from '../../generated/prisma/client.js'
import { decideGoogleAccountAction } from './auth-security.js'
import { establishPassword, verifyPasswordCredentials } from './password-setup.js'
import { sendEmailVerificationEmail, sendPasswordResetEmail } from '../../services/email.service.js'
import { clearSessionCookies, createSession, getClientApp, getSessionCookieNames, publicUser, refreshSession, revokeSession } from '../../middleware/verify-token.js'
import { changePasswordSchema, googleClaimSchema, googleSchema, loginSchema, registerSchema, resetPasswordSchema, resetRequestSchema, setPasswordSchema, verifyEmailSchema } from './auth.schemas.js'

const googleClient = new OAuth2Client()
const EMAIL_TOKEN_TTL_MS = 30 * 60_000
const GOOGLE_CLAIM_TTL = '10m'

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function issueGoogleClaimToken(user: { id: string; email: string }, google: { sub: string; name?: string }) {
  return jwt.sign({
    purpose: 'google-claim',
    email: user.email,
    googleSubject: google.sub,
    fullName: google.name?.slice(0, 120) || 'Bạn đọc',
  }, env.JWT_ACCESS_SECRET, { subject: user.id, issuer: 'bookstores-api', audience: 'bookstores-google-claim', expiresIn: GOOGLE_CLAIM_TTL, algorithm: 'HS256' })
}

export const authController = {
  register: (async (req, res) => {
    if (getClientApp(req) === 'admin') throw new HttpError(403, 'Không thể đăng ký từ cổng quản trị.', 'ADMIN_REGISTRATION_DISABLED')
    const input = registerSchema.parse(req.body)
    const [existing, phoneOwner] = await Promise.all([
      prisma.user.findUnique({ where: { email: input.email }, select: { id: true, googleSubject: true, passwordHash: true } }),
      input.phone ? prisma.user.findFirst({ where: { phone: input.phone }, select: { id: true } }) : Promise.resolve(null),
    ])
    if (existing?.googleSubject && !existing.passwordHash) throw new HttpError(409, 'Email này đã được tạo bằng Google. Hãy đăng nhập bằng Google, sau đó thiết lập mật khẩu trong trang Tài khoản.', 'GOOGLE_ACCOUNT_NEEDS_PASSWORD_SETUP')
    if (existing) throw new HttpError(409, 'Email này đã được đăng ký.', 'EMAIL_EXISTS')
    if (phoneOwner) throw new HttpError(409, 'Số điện thoại này đã được đăng ký.', 'PHONE_EXISTS')

    const rawToken = randomBytes(32).toString('base64url')
    let user
    try {
      user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({ data: { email: input.email, fullName: input.fullName, phone: input.phone ?? null, passwordHash: await bcrypt.hash(input.password, 12) } })
        await tx.emailVerificationToken.create({ data: { userId: created.id, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS) } })
        return created
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = error.meta?.target
        const fields = Array.isArray(target) ? target : [String(target ?? '')]
        if (fields.some((field) => field.toLowerCase().includes('phone'))) throw new HttpError(409, 'Số điện thoại này đã được đăng ký.', 'PHONE_EXISTS')
        if (fields.some((field) => field.toLowerCase().includes('email'))) throw new HttpError(409, 'Email này đã được đăng ký.', 'EMAIL_EXISTS')
      }
      throw error
    }
    let verificationEmailSent = false
    let verificationEmailError: string | undefined
    try {
      verificationEmailSent = (await sendEmailVerificationEmail(user.email, user.fullName, rawToken)).sent
    } catch (error) {
      verificationEmailError = error instanceof HttpError ? error.code : 'VERIFICATION_EMAIL_FAILED'
      console.error('Account created but verification email was not delivered', error)
    }
    await createSession(req, res, user.id)
    res.status(201).json({ success: true, data: { user: publicUser(user), verificationRequired: true, verificationEmailSent, ...(verificationEmailError ? { verificationEmailError } : {}) } })
  }) satisfies RequestHandler,

  login: (async (req, res) => {
    const input = loginSchema.parse(req.body)
    let user
    if (input.identifier.includes('@')) user = await prisma.user.findUnique({ where: { email: input.identifier } })
    else {
      const matches = await prisma.user.findMany({ where: { phone: input.identifier }, take: 2 })
      user = matches.length === 1 ? matches[0]! : null
    }
    const valid = await verifyPasswordCredentials(user?.passwordHash ?? null, input.password)
    if (!user || !valid || !user.isActive) throw new HttpError(401, 'Thông tin đăng nhập hoặc mật khẩu không đúng.', 'INVALID_CREDENTIALS')
    if (getClientApp(req) === 'admin' && user.role !== UserRole.ADMIN) throw new HttpError(403, 'Tài khoản không có quyền truy cập hệ thống quản trị.', 'ADMIN_ACCESS_REQUIRED')
    await createSession(req, res, user.id)
    res.json({ success: true, data: { user: publicUser(user) } })
  }) satisfies RequestHandler,

  google: (async (req, res) => {
    const { credential } = googleSchema.parse(req.body)
    if (!env.GOOGLE_CLIENT_ID) throw new HttpError(503, 'Đăng nhập Google chưa được cấu hình.', 'GOOGLE_NOT_CONFIGURED')
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID })
    const payload = ticket.getPayload()
    if (!payload?.sub || !payload.email || payload.email_verified !== true) throw new HttpError(401, 'Tài khoản Google chưa xác minh email.', 'INVALID_GOOGLE_ACCOUNT')
    const email = payload.email.toLowerCase()

    let user = await prisma.user.findUnique({ where: { googleSubject: payload.sub } })
    if (!user) {
      user = await prisma.user.findUnique({ where: { email } })
      if (user) {
        const accountAction = decideGoogleAccountAction(user, payload.sub)
        if (accountAction === 'REJECT_ADMIN') throw new HttpError(403, 'Không thể liên kết tài khoản quản trị với Google.', 'ADMIN_GOOGLE_LINK_DISABLED')
        if (accountAction === 'REJECT_DISABLED') throw new HttpError(403, 'Tài khoản đã bị khóa.', 'ACCOUNT_DISABLED')
        if (accountAction === 'REJECT_SUBJECT_CONFLICT') throw new HttpError(409, 'Email này đã liên kết với một tài khoản Google khác.', 'GOOGLE_ACCOUNT_LINK_CONFLICT')
        if (accountAction === 'USE_LINKED_ACCOUNT') {
          if (!user.emailVerifiedAt) {
            const now = new Date()
            user = await prisma.$transaction(async (tx) => {
              const updated = await tx.user.update({ where: { id: user!.id }, data: { emailVerifiedAt: now } })
              await tx.emailVerificationToken.updateMany({ where: { userId: user!.id, usedAt: null }, data: { usedAt: now } })
              return updated
            })
          }
        } else if (accountAction === 'LINK_VERIFIED_ACCOUNT') {
          const linked = await prisma.user.updateMany({ where: { id: user.id, role: UserRole.CUSTOMER, emailVerifiedAt: { not: null }, googleSubject: null }, data: { googleSubject: payload.sub } })
          user = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
          await prisma.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } })
          if (linked.count !== 1 && user.googleSubject !== payload.sub) throw new HttpError(409, 'Tài khoản vừa được thay đổi. Vui lòng thử đăng nhập lại.', 'GOOGLE_ACCOUNT_LINK_CONFLICT')
        } else {
          throw new HttpError(409, 'Tài khoản đã tồn tại nhưng email chưa được xác minh. Nếu tiếp tục bằng Google, mật khẩu hiện tại sẽ bị vô hiệu hóa và các phiên đăng nhập cũ sẽ bị thu hồi.', 'UNVERIFIED_EMAIL_ACCOUNT_EXISTS', { claimToken: issueGoogleClaimToken({ id: user.id, email: user.email }, { sub: payload.sub, name: payload.name }) })
        }
      } else {
        if (getClientApp(req) === 'admin') throw new HttpError(403, 'Tài khoản không có quyền truy cập hệ thống quản trị.', 'ADMIN_ACCESS_REQUIRED')
        user = await prisma.user.create({ data: { email, emailVerifiedAt: new Date(), googleSubject: payload.sub, fullName: payload.name?.slice(0, 120) || 'Bạn đọc mới' } })
      }
    }
    if (!user.isActive) throw new HttpError(403, 'Tài khoản đã bị khóa.', 'ACCOUNT_DISABLED')
    if (user.role === UserRole.ADMIN && getClientApp(req) !== 'admin') throw new HttpError(403, 'Tài khoản quản trị chỉ được đăng nhập từ cổng quản trị.', 'ADMIN_ACCESS_REQUIRED')
    if (getClientApp(req) === 'admin' && user.role !== UserRole.ADMIN) throw new HttpError(403, 'Tài khoản không có quyền truy cập hệ thống quản trị.', 'ADMIN_ACCESS_REQUIRED')
    await createSession(req, res, user.id)
    res.json({ success: true, data: { user: publicUser(user) } })
  }) satisfies RequestHandler,

  claimGoogle: (async (req, res) => {
    const { claimToken } = googleClaimSchema.parse(req.body)
    let claims: jwt.JwtPayload
    try {
      const verified = jwt.verify(claimToken, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'], issuer: 'bookstores-api', audience: 'bookstores-google-claim' })
      if (typeof verified === 'string' || verified.purpose !== 'google-claim' || typeof verified.sub !== 'string' || typeof verified.email !== 'string' || typeof verified.googleSubject !== 'string') throw new Error('Invalid Google claim token')
      claims = verified
    } catch {
      throw new HttpError(401, 'Yêu cầu liên kết Google đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập Google lại.', 'INVALID_GOOGLE_CLAIM')
    }
    if (getClientApp(req) === 'admin') throw new HttpError(403, 'Không thể liên kết tài khoản quản trị với Google.', 'ADMIN_GOOGLE_LINK_DISABLED')
    const now = new Date()
    const user = await prisma.$transaction(async (tx) => {
      const claimed = await tx.user.updateMany({
        where: { id: claims.sub, email: claims.email, role: UserRole.CUSTOMER, isActive: true, googleSubject: null },
        data: { googleSubject: claims.googleSubject, emailVerifiedAt: now, passwordHash: null, tokenVersion: { increment: 1 }, fullName: typeof claims.fullName === 'string' ? claims.fullName : undefined },
      })
      if (claimed.count !== 1) throw new HttpError(409, 'Tài khoản đã được liên kết hoặc thay đổi. Vui lòng đăng nhập lại.', 'GOOGLE_CLAIM_CONFLICT')
      await tx.authSession.updateMany({ where: { userId: claims.sub, revokedAt: null }, data: { revokedAt: now } })
      await tx.emailVerificationToken.updateMany({ where: { userId: claims.sub, usedAt: null }, data: { usedAt: now } })
      return tx.user.findUniqueOrThrow({ where: { id: claims.sub } })
    })
    await createSession(req, res, user.id)
    res.json({ success: true, data: { user: publicUser(user), claimed: true } })
  }) satisfies RequestHandler,

  refresh: (async (req, res) => {
    const token = req.cookies?.[getSessionCookieNames(req).refresh]
    if (!token) throw new HttpError(401, 'Phiên đăng nhập đã hết hạn hoặc không còn hiệu lực.', 'SESSION_EXPIRED')
    const user = await refreshSession(req, res, token)
    res.json({ success: true, data: { refreshed: true, user: publicUser(user) } })
  }) satisfies RequestHandler,

  logout: (async (req, res) => {
    const names = getSessionCookieNames(req)
    try { await revokeSession(req.cookies?.[names.refresh], req.cookies?.[names.access]) }
    finally { clearSessionCookies(req, res) }
    res.json({ success: true, data: { loggedOut: true } })
  }) satisfies RequestHandler,

  verifyEmail: (async (req, res) => {
    const { token } = verifyEmailSchema.parse(req.body)
    const tokenHash = hashToken(token)
    const now = new Date()
    const verification = await prisma.emailVerificationToken.findUnique({ where: { tokenHash }, select: { id: true, userId: true, usedAt: true, expiresAt: true } })
    if (!verification || verification.usedAt || verification.expiresAt <= now) throw new HttpError(400, 'Liên kết xác minh đã hết hạn hoặc không hợp lệ.', 'INVALID_VERIFICATION_TOKEN')
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.emailVerificationToken.updateMany({ where: { id: verification.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } })
      if (consumed.count !== 1) throw new HttpError(400, 'Liên kết xác minh đã được sử dụng hoặc hết hạn.', 'INVALID_VERIFICATION_TOKEN')
      await tx.user.update({ where: { id: verification.userId }, data: { emailVerifiedAt: now, tokenVersion: { increment: 1 } } })
      await tx.authSession.updateMany({ where: { userId: verification.userId, revokedAt: null }, data: { revokedAt: now } })
      await tx.emailVerificationToken.updateMany({ where: { userId: verification.userId, id: { not: verification.id }, usedAt: null }, data: { usedAt: now } })
    })
    const user = await prisma.user.findUniqueOrThrow({ where: { id: verification.userId } })
    clearSessionCookies(req, res)
    res.json({ success: true, data: { verified: true, user: publicUser(user) } })
  }) satisfies RequestHandler,

  setPassword: (async (req, res) => {
    const { password } = setPasswordSchema.parse(req.body)
    const account = await establishPassword(req.user!.id, password, {
      findAccount: (id) => prisma.user.findUnique({ where: { id }, select: { id: true, passwordHash: true, emailVerifiedAt: true } }),
      saveIfUnset: async (id, passwordHash) => (await prisma.user.updateMany({ where: { id, passwordHash: null, emailVerifiedAt: { not: null } }, data: { passwordHash } })).count === 1,
      hashPassword: (value) => bcrypt.hash(value, 12),
    })
    if (!account) throw new HttpError(404, 'Tài khoản không tồn tại.', 'USER_NOT_FOUND')
    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } })
    res.json({ success: true, data: { user: publicUser(user) }, message: 'Đã thiết lập mật khẩu đăng nhập.' })
  }) satisfies RequestHandler,

  resendVerification: (async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, email: true, fullName: true, emailVerifiedAt: true, isActive: true } })
    if (!user || !user.isActive) throw new HttpError(404, 'Không tìm thấy tài khoản.', 'USER_NOT_FOUND')
    if (user.emailVerifiedAt) throw new HttpError(409, 'Email của bạn đã được xác minh.', 'EMAIL_ALREADY_VERIFIED')
    const rawToken = randomBytes(32).toString('base64url')
    const now = new Date()
    await prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } })
      await tx.emailVerificationToken.create({ data: { userId: user.id, tokenHash: hashToken(rawToken), expiresAt: new Date(now.getTime() + EMAIL_TOKEN_TTL_MS) } })
    })
    const delivery = await sendEmailVerificationEmail(user.email, user.fullName, rawToken)
    res.json({ success: true, data: { sent: delivery.sent } })
  }) satisfies RequestHandler,

  requestPasswordReset: (async (req, res) => {
    const { email } = resetRequestSchema.parse(req.body)
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, fullName: true, isActive: true } })
    if (user?.isActive) {
      const rawToken = randomBytes(32).toString('base64url')
      const tokenHash = hashToken(rawToken)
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
    const tokenHash = hashToken(input.token)
    const token = await prisma.passwordResetToken.findUnique({ where: { tokenHash } })
    const now = new Date()
    if (!token || token.consumedAt || token.expiresAt <= now) throw new HttpError(400, 'Liên kết đã hết hạn hoặc không hợp lệ.', 'INVALID_RESET_TOKEN')
    const passwordHash = await bcrypt.hash(input.password, 12)
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: token.id, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } })
      if (claimed.count !== 1) throw new HttpError(400, 'Liên kết đã được sử dụng, hết hạn hoặc không hợp lệ.', 'INVALID_RESET_TOKEN')
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash, tokenVersion: { increment: 1 } } })
      await tx.user.updateMany({ where: { id: token.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } })
      await tx.emailVerificationToken.updateMany({ where: { userId: token.userId, usedAt: null }, data: { usedAt: now } })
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
      prisma.user.update({ where: { id: user.id }, data: { passwordHash, tokenVersion: { increment: 1 } } }),
      prisma.authSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now } }),
    ])
    await createSession(req, res, user.id)
    res.json({ success: true, data: { changed: true }, message: 'Mật khẩu đã được cập nhật.' })
  }) satisfies RequestHandler,
}
