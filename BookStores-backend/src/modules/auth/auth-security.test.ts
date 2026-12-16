import assert from 'node:assert/strict'
import test from 'node:test'
import { UserRole } from '../../generated/prisma/client.js'
import { decideGoogleAccountAction, isTokenVersionCurrent } from './auth-security.js'

test('an unverified password account requires explicit Google claim instead of automatic linking', () => {
  const result = decideGoogleAccountAction({ role: UserRole.CUSTOMER, isActive: true, googleSubject: null, emailVerifiedAt: null }, 'google-subject')
  assert.equal(result, 'REQUIRE_ACCOUNT_CLAIM')
})

test('verified customer accounts can be linked, while admin and conflicting identities are rejected', () => {
  const verified = { role: UserRole.CUSTOMER, isActive: true, googleSubject: null, emailVerifiedAt: new Date() }
  assert.equal(decideGoogleAccountAction(verified, 'google-subject'), 'LINK_VERIFIED_ACCOUNT')
  assert.equal(decideGoogleAccountAction({ ...verified, role: UserRole.ADMIN }, 'google-subject'), 'REJECT_ADMIN')
  assert.equal(decideGoogleAccountAction({ ...verified, googleSubject: 'different' }, 'google-subject'), 'REJECT_SUBJECT_CONFLICT')
})

test('token version invalidates old access and refresh JWTs while preserving version-zero legacy sessions', () => {
  assert.equal(isTokenVersionCurrent(2, 2), true)
  assert.equal(isTokenVersionCurrent(1, 2), false)
  assert.equal(isTokenVersionCurrent(undefined, 0), true)
  assert.equal(isTokenVersionCurrent(undefined, 1), false)
})
