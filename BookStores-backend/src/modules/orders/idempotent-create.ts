function isUniqueConstraintViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'P2002')
}

export async function runIdempotentCreate<T>(
  idempotencyKey: string | undefined,
  findExisting: () => Promise<T | null>,
  create: () => Promise<T>,
): Promise<{ value: T; replayed: boolean }> {
  if (idempotencyKey) {
    const existing = await findExisting()
    if (existing) return { value: existing, replayed: true }
  }

  try {
    return { value: await create(), replayed: false }
  } catch (error) {
    if (idempotencyKey && isUniqueConstraintViolation(error)) {
      const existing = await findExisting()
      if (existing) return { value: existing, replayed: true }
    }
    throw error
  }
}
