import { z } from 'zod'
import { isVietnamesePhone, normalizeVietnamesePhone } from '../../lib/vietnam-phone.js'

const bcryptSafePassword = (minimum: number, message: string) => z.string().min(minimum, message).max(128)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes for bcrypt.')

const optionalVietnamesePhone = z.string().trim().max(24).transform(normalizeVietnamesePhone)
  .refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.')

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: bcryptSafePassword(12, 'Mật khẩu phải có ít nhất 12 ký tự.'),
  phone: z.preprocess((value) => value === '' ? null : value, optionalVietnamesePhone.optional().nullable()),
})

const loginIdentifierSchema = z.string().trim().min(1).max(254).refine((value) => {
  const isEmail = z.string().email().safeParse(value).success
  const digitCount = value.replace(/\D/g, '').length
  const isPhone = /^[+0-9\s().-]+$/.test(value) && digitCount >= 8 && digitCount <= 15
  return isEmail || isPhone
}, 'Enter a valid email address or phone number.').transform((value) => z.string().email().safeParse(value).success ? value.toLowerCase() : normalizeVietnamesePhone(value))

export const loginSchema = z.object({ email: loginIdentifierSchema, password: z.string().min(1).max(128) }).transform(({ email, password }) => ({ identifier: email, password }))
export const googleSchema = z.object({ credential: z.string().min(20).max(8192) })
export const googleClaimSchema = z.object({ claimToken: z.string().min(40).max(2048) })
export const verifyEmailSchema = z.object({ token: z.string().min(40).max(256) })
export const setPasswordSchema = z.object({ password: bcryptSafePassword(12, 'Mật khẩu phải có ít nhất 12 ký tự.') })
export const resetRequestSchema = z.object({ email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()) })
export const resetPasswordSchema = z.object({ token: z.string().min(40).max(256), password: bcryptSafePassword(12, 'Mật khẩu phải có ít nhất 12 ký tự.') })

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.').max(128),
  newPassword: z.string()
    .min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự.')
    .max(128)
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Mật khẩu mới vượt quá độ dài an toàn của bcrypt.'),
  confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới.').max(128),
}).superRefine((value, context) => {
  if (value.newPassword === value.currentPassword) {
    context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Mật khẩu mới phải khác mật khẩu hiện tại.' })
  }
  if (value.confirmPassword !== value.newPassword) {
    context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Xác nhận mật khẩu chưa khớp.' })
  }
})

export const profileSchema = z.object({ fullName: z.string().trim().min(2).max(120).optional(), phone: z.preprocess((value) => value === '' ? null : value, optionalVietnamesePhone.optional().nullable()) }).refine((value) => value.fullName !== undefined || value.phone !== undefined)
export const addressSchema = z.object({
  label: z.string().trim().min(1).max(50).default('Nhà riêng'),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).transform(normalizeVietnamesePhone).refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.'),
  province: z.string().trim().min(1).max(100),
  provinceId: z.number().int().positive().nullable().optional(),
  district: z.string().trim().min(1).max(100),
  districtId: z.number().int().positive().nullable().optional(),
  ward: z.string().trim().min(1).max(100),
  wardCode: z.string().trim().min(1).max(24).nullable().optional(),
  street: z.string().trim().min(3).max(200),
  isDefault: z.boolean().default(false),
})
