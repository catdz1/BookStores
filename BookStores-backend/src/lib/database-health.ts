export type DatabaseHealth = { status: 'ok'; database: 'up' } | { status: 'degraded'; database: 'down' }

export async function checkDatabaseHealth(query: () => Promise<unknown>): Promise<DatabaseHealth> {
  try {
    await query()
    return { status: 'ok', database: 'up' }
  } catch {
    return { status: 'degraded', database: 'down' }
  }
}
