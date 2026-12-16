import { HttpError } from '../../lib/http-error.js'

export type HasIdempotencyHash = { idempotencyHash: string | null }

export function assertIdempotencyPayload<T extends HasIdempotencyHash>(order: T, expectedHash: string) {
  if (order.idempotencyHash !== expectedHash) {
    throw new HttpError(409, 'Khóa Idempotency-Key này đã được dùng với nội dung đơn hàng khác.', 'IDEMPOTENCY_PAYLOAD_MISMATCH')
  }
}

export async function findIdempotentReplay<T extends HasIdempotencyHash>(
  findExisting: () => Promise<T | null>,
  expectedHash: string,
  retries = 0,
  delayMs = 100,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T | null> {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await wait(delayMs)
    const existing = await findExisting()
    if (existing) {
      assertIdempotencyPayload(existing, expectedHash)
      return existing
    }
  }
  return null
}
