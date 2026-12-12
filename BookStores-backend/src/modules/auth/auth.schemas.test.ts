import assert from 'node:assert/strict'
import test from 'node:test'
import { changePasswordSchema, loginSchema, profileSchema, registerSchema } from './auth.schemas.js'

test('login accepts an email identifier and normalizes its case', () => {
  assert.deepEqual(loginSchema.parse({ email: 'Admin@Example.com', password: 'secret' }), {
    identifier: 'admin@example.com',
    password: 'secret',
  })
})

test('login accepts a Vietnamese phone number as the existing email field', () => {
  assert.deepEqual(loginSchema.parse({ email: '090 1234 567', password: 'secret' }), {
    identifier: '0901234567',
    password: 'secret',
  })
})

test('login rejects an identifier that is neither an email nor a phone number', () => {
  assert.equal(loginSchema.safeParse({ email: 'not-an-identifier', password: 'secret' }).success, false)
})

test('change password accepts matching passwords with a distinct new password', () => {
  assert.deepEqual(changePasswordSchema.parse({ currentPassword: 'current-pass', newPassword: 'new-pass-123', confirmPassword: 'new-pass-123' }), {
    currentPassword: 'current-pass',
    newPassword: 'new-pass-123',
    confirmPassword: 'new-pass-123',
  })
})

test('change password rejects a short or unchanged password', () => {
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'current-pass', newPassword: 'short', confirmPassword: 'short' }).success, false)
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'same-password', newPassword: 'same-password', confirmPassword: 'same-password' }).success, false)
})

test('change password rejects a confirmation that does not match', () => {
  assert.equal(changePasswordSchema.safeParse({ currentPassword: 'current-pass', newPassword: 'new-pass-123', confirmPassword: 'different-pass' }).success, false)
})

test('registration normalizes Vietnamese phone numbers and rejects bcrypt-overlong UTF-8 passwords', async () => {
  const result = registerSchema.parse({ fullName: 'Nguyễn An', email: 'an@example.com', password: 'a-secure-password', phone: '+84 90 1234 567' })
  assert.equal(result.phone, '0901234567')
  assert.equal(registerSchema.safeParse({ fullName: 'Nguyễn An', email: 'an@example.com', password: 'đ'.repeat(40) }).success, false)
})

test('profile phone updates normalize input and reject duplicate-invalid formats at validation', () => {
  assert.equal(profileSchema.parse({ phone: '+84 912 345 678' }).phone, '0912345678')
  assert.equal(profileSchema.safeParse({ phone: '123456' }).success, false)
  assert.equal(profileSchema.safeParse({}).success, false)
})
