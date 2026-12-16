import type { RequestHandler } from 'express'
import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { addressSchema, profileSchema } from './users.schemas.js'
import { routeParam } from '../../lib/route-param.js'
import { UserRole } from '../../generated/prisma/client.js'
import { Prisma } from '../../generated/prisma/client.js'
import { z } from 'zod'

export const usersController = {
  me: (async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, email: true, fullName: true, phone: true, role: true, emailVerifiedAt: true, passwordHash: true, addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] } } })
    res.json({ success: true, data: { user: user ? { id: user.id, email: user.email, fullName: user.fullName, phone: user.phone, role: user.role, emailVerifiedAt: user.emailVerifiedAt, hasPassword: Boolean(user.passwordHash), addresses: user.addresses } : null } })
  }) satisfies RequestHandler,

  updateProfile: (async (req, res) => {
    const input = profileSchema.parse(req.body)
    if (input.phone) {
      const duplicate = await prisma.user.findFirst({ where: { phone: input.phone, id: { not: req.user!.id } }, select: { id: true } })
      if (duplicate) throw new HttpError(409, 'Số điện thoại này đã được tài khoản khác sử dụng.', 'PHONE_EXISTS')
    }
    let user
    try {
      user = await prisma.user.update({ where: { id: req.user!.id }, data: input, select: { id: true, email: true, fullName: true, phone: true, role: true } })
    } catch (error) {
      if (input.phone && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new HttpError(409, 'Số điện thoại này đã được tài khoản khác sử dụng.', 'PHONE_EXISTS')
      throw error
    }
    res.json({ success: true, data: { user } })
  }) satisfies RequestHandler,

  addAddress: (async (req, res) => {
    const input = addressSchema.parse(req.body)
    const address = await prisma.$transaction(async (tx) => {
      if (input.isDefault) await tx.address.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } })
      return tx.address.create({ data: { ...input, userId: req.user!.id } })
    })
    res.status(201).json({ success: true, data: { address } })
  }) satisfies RequestHandler,

  updateAddress: (async (req, res) => {
    const input = addressSchema.partial().parse(req.body)
    const existing = await prisma.address.findFirst({ where: { id: routeParam(req, 'id'), userId: req.user!.id }, select: { id: true } })
    if (!existing) throw new HttpError(404, 'Không tìm thấy địa chỉ.', 'ADDRESS_NOT_FOUND')
    const address = await prisma.$transaction(async (tx) => {
      if (input.isDefault) await tx.address.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } })
      return tx.address.update({ where: { id: existing.id }, data: input })
    })
    res.json({ success: true, data: { address } })
  }) satisfies RequestHandler,

  deleteAddress: (async (req, res) => {
    const deleted = await prisma.address.deleteMany({ where: { id: routeParam(req, 'id'), userId: req.user!.id } })
    if (!deleted.count) throw new HttpError(404, 'Không tìm thấy địa chỉ.', 'ADDRESS_NOT_FOUND')
    res.json({ success: true, data: { deleted: true } })
  }) satisfies RequestHandler,

  adminList: (async (req, res) => {
    const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : undefined
    const items = await prisma.user.findMany({ where: search ? { OR: [{ email: { contains: search, mode: 'insensitive' } }, { fullName: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }] } : {}, select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true, createdAt: true, _count: { select: { orders: true } } }, orderBy: { createdAt: 'desc' }, take: 300 })
    res.json({ success: true, data: { items } })
  }) satisfies RequestHandler,

  adminUpdate: (async (req, res) => {
    const input = z.object({ role: z.nativeEnum(UserRole).optional(), isActive: z.boolean().optional() }).refine((value) => Object.keys(value).length > 0).parse(req.body)
    const targetId = routeParam(req, 'id')
    if (targetId === req.user!.id && (input.role === UserRole.CUSTOMER || input.isActive === false)) throw new HttpError(409, 'Không thể tự hạ quyền hoặc khóa tài khoản đang sử dụng.', 'SELF_ROLE_CHANGE_BLOCKED')
    const user = await prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, isActive: true } })
      if (!current) throw new HttpError(404, 'Không tìm thấy tài khoản.', 'USER_NOT_FOUND')
      const losesAdmin = current.role === UserRole.ADMIN && (input.role === UserRole.CUSTOMER || input.isActive === false)
      if (losesAdmin) {
        const activeAdmins = await tx.user.count({ where: { role: UserRole.ADMIN, isActive: true } })
        if (activeAdmins <= 1) throw new HttpError(409, 'Cửa hàng phải còn ít nhất một quản trị viên đang hoạt động.', 'LAST_ADMIN')
      }
      return tx.user.update({ where: { id: targetId }, data: input, select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true } })
    }, { isolationLevel: 'Serializable' })
    res.json({ success: true, data: { user } })
  }) satisfies RequestHandler,
}
