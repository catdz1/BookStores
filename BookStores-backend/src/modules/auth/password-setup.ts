import { HttpError } from '../../lib/http-error.js'
import bcrypt from 'bcryptjs'

export type PasswordSetupAccount = {
  id: string
  passwordHash: string | null
  emailVerifiedAt: Date | null
}

export type PasswordSetupDependencies = {
  findAccount: (id: string) => Promise<PasswordSetupAccount | null>
  saveIfUnset: (id: string, passwordHash: string) => Promise<boolean>
  hashPassword: (password: string) => Promise<string>
}

export async function verifyPasswordCredentials(passwordHash: string | null, password: string) {
  return passwordHash ? bcrypt.compare(password, passwordHash) : false
}

export async function establishPassword(id: string, password: string, dependencies: PasswordSetupDependencies) {
  const current = await dependencies.findAccount(id)
  if (!current) throw new HttpError(404, 'Không tìm thấy tài khoản.', 'USER_NOT_FOUND')
  if (current.passwordHash) throw new HttpError(400, 'Tài khoản đã có mật khẩu. Hãy dùng chức năng đổi mật khẩu.', 'PASSWORD_ALREADY_SET')
  if (!current.emailVerifiedAt) throw new HttpError(403, 'Hãy xác minh email trước khi thiết lập mật khẩu.', 'EMAIL_NOT_VERIFIED')

  const passwordHash = await dependencies.hashPassword(password)
  const saved = await dependencies.saveIfUnset(current.id, passwordHash)
  if (!saved) {
    const latest = await dependencies.findAccount(current.id)
    if (latest?.passwordHash) throw new HttpError(400, 'Tài khoản đã có mật khẩu. Hãy dùng chức năng đổi mật khẩu.', 'PASSWORD_ALREADY_SET')
    throw new HttpError(409, 'Tài khoản đã thay đổi. Vui lòng tải lại trang và thử lại.', 'PASSWORD_SETUP_CONFLICT')
  }
  return dependencies.findAccount(current.id)
}
