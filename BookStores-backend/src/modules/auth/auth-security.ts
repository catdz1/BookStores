import { UserRole } from '../../generated/prisma/client.js'

type LinkableAccount = {
  role: UserRole
  isActive: boolean
  googleSubject: string | null
  emailVerifiedAt: Date | null
}

export type GoogleAccountAction = 'REJECT_ADMIN' | 'REJECT_DISABLED' | 'REJECT_SUBJECT_CONFLICT' | 'USE_LINKED_ACCOUNT' | 'LINK_VERIFIED_ACCOUNT' | 'REQUIRE_ACCOUNT_CLAIM'

export function decideGoogleAccountAction(account: LinkableAccount, googleSubject: string): GoogleAccountAction {
  if (account.role === UserRole.ADMIN) return 'REJECT_ADMIN'
  if (!account.isActive) return 'REJECT_DISABLED'
  if (account.googleSubject) return account.googleSubject === googleSubject ? 'USE_LINKED_ACCOUNT' : 'REJECT_SUBJECT_CONFLICT'
  return account.emailVerifiedAt ? 'LINK_VERIFIED_ACCOUNT' : 'REQUIRE_ACCOUNT_CLAIM'
}

export function isTokenVersionCurrent(tokenVersion: unknown, currentVersion: number) {
  return typeof tokenVersion === 'number' ? tokenVersion === currentVersion : currentVersion === 0
}
