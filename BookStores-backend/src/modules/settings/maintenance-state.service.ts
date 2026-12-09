import { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'

export type MaintenanceSettings = Record<string, unknown>

function asRecord(value: unknown): MaintenanceSettings {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as MaintenanceSettings : {}
}

/** Reads and resolves a due maintenance schedule atomically from SystemSetting. */
export async function getEffectiveMaintenanceSettings(): Promise<MaintenanceSettings> {
  return prisma.$transaction(async (tx) => {
    const setting = await tx.systemSetting.findUnique({ where: { key: 'notifications' }, select: { value: true } })
    const current = asRecord(setting?.value)
    const maintenanceMode = current.maintenanceMode === true
    const scheduledAt = typeof current.scheduledMaintenanceAt === 'string' ? current.scheduledMaintenanceAt : null

    if (maintenanceMode && scheduledAt) {
      const normalized = { ...current, scheduledMaintenanceAt: null }
      await tx.systemSetting.upsert({ where: { key: 'notifications' }, create: { key: 'notifications', value: normalized as Prisma.InputJsonValue }, update: { value: normalized as Prisma.InputJsonValue } })
      return normalized
    }

    const scheduledTime = scheduledAt ? Date.parse(scheduledAt) : Number.NaN
    if (!maintenanceMode && Number.isFinite(scheduledTime) && Date.now() >= scheduledTime) {
      const activated = { ...current, maintenanceMode: true, scheduledMaintenanceAt: null }
      await tx.systemSetting.upsert({ where: { key: 'notifications' }, create: { key: 'notifications', value: activated as Prisma.InputJsonValue }, update: { value: activated as Prisma.InputJsonValue } })
      return activated
    }

    return { ...current, maintenanceMode, scheduledMaintenanceAt: scheduledAt }
  })
}
