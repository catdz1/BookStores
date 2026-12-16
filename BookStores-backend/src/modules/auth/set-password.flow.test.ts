import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import test from 'node:test'
import { HttpError } from '../../lib/http-error.js'
import { establishPassword, verifyPasswordCredentials } from './password-setup.js'

test('Google account sets a password once and can authenticate with the new password', async () => {
  const storedAccount = {
    id: 'google-customer-1',
    passwordHash: null as string | null,
    emailVerifiedAt: new Date(),
  }
  const dependencies = {
    findAccount: async (id: string) => id === storedAccount.id ? { ...storedAccount } : null,
    saveIfUnset: async (id: string, passwordHash: string) => {
      if (id !== storedAccount.id || storedAccount.passwordHash !== null) return false
      storedAccount.passwordHash = passwordHash
      return true
    },
    hashPassword: (password: string) => bcrypt.hash(password, 12),
  }

  const newPassword = 'a-new-google-password-123'
  const first = await establishPassword(storedAccount.id, newPassword, dependencies)
  assert.equal(first?.id, storedAccount.id)
  assert.ok(storedAccount.passwordHash)
  assert.equal(await bcrypt.compare(newPassword, storedAccount.passwordHash), true)

  await assert.rejects(
    establishPassword(storedAccount.id, 'another-password-123', dependencies),
    (error: unknown) => error instanceof HttpError && error.statusCode === 400 && error.code === 'PASSWORD_ALREADY_SET',
  )

  assert.equal(await verifyPasswordCredentials(storedAccount.passwordHash, newPassword), true)
  assert.equal(await verifyPasswordCredentials(storedAccount.passwordHash, 'wrong-password'), false)
})
