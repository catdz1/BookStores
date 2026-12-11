import { z } from 'zod'

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
})

const loginIdentifierSchema = z.string().trim().min(1).max(254).refine((value) => {
  const isEmail = z.string().email().safeParse(value).success
  const digitCount = value.replace(/\D/g, '').length
  const isPhone = /^[+0-9\s().-]+$/.test(value) && digitCount >= 8 && digitCount <= 15
  return isEmail || isPhone
}, 'Enter a valid email address or phone number.').transform((value) => z.string().email().safeParse(value).success ? value.toLowerCase() : value)

export const loginSchema = z.object({ email: loginIdentifierSchema, password: z.string().min(1).max(128) }).transform(({ email, password }) => ({ identifier: email, password }))
export const googleSchema = z.object({ credential: z.string().min(20).max(8192) })
export const resetRequestSchema = z.object({ email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()) })
export const resetPasswordSchema = z.object({ token: z.string().min(40).max(256), password: z.string().min(12).max(128) })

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

export const profileSchema = z.object({ fullName: z.string().trim().min(2).max(120).optional(), phone: z.string().trim().max(20).optional().nullable() }).refine((value) => Object.keys(value).length > 0)
export const addressSchema = z.object({
  label: z.string().trim().min(1).max(50).default('Nhà riêng'),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  province: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  ward: z.string().trim().min(1).max(100),
  street: z.string().trim().min(3).max(200),
  isDefault: z.boolean().default(false),
})
