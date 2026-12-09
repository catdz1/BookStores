import { env, hasPayosConfig } from '../../config/env.js'
import { prisma } from '../../lib/prisma.js'
import { getEffectiveMaintenanceSettings } from './maintenance-state.service.js'

type SettingsRecord = Record<string, unknown>

function asRecord(value: unknown): SettingsRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as SettingsRecord : {}
}

function asText(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function asAmount(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fallback
}

export function toPublicStoreSettings(values: Record<string, unknown>) {
  const general = asRecord(values.general)
  const payment = asRecord(values.payment)
  const notifications = asRecord(values.notifications)
  const scheduledMaintenanceAt = typeof notifications.scheduledMaintenanceAt === 'string' && Number.isFinite(Date.parse(notifications.scheduledMaintenanceAt))
    ? new Date(notifications.scheduledMaintenanceAt).toISOString()
    : null
  const configuredPayos = typeof payment.payosEnabled === 'boolean'
    ? payment.payosEnabled
    : typeof payment.vietQrEnabled === 'boolean'
      ? payment.vietQrEnabled
      : hasPayosConfig()

  return {
    storeName: asText(general.storeName, 'Hiệu Sách Văn Chương'),
    slogan: asText(general.slogan, 'Mở trang sách, mở một thế giới.'),
    hotline: asText(general.phone, '1900 6868'),
    email: asText(general.contactEmail, 'hotro@hieusachvanchuong.vn'),
    address: asText(general.address, 'Hà Nội, Việt Nam'),
    shippingFee: asAmount(payment.shippingFeeVnd, env.SHIPPING_FEE_VND),
    freeShippingThreshold: asAmount(payment.freeShippingThresholdVnd, env.FREE_SHIPPING_THRESHOLD_VND),
    codEnabled: payment.codEnabled !== false,
    payosEnabled: configuredPayos && hasPayosConfig(),
    maintenanceMode: notifications.maintenanceMode === true,
    scheduledMaintenanceAt,
  }
}

export async function getPublicStoreSettings() {
  const [rows, notifications] = await Promise.all([prisma.systemSetting.findMany({
    where: { key: { in: ['general', 'payment', 'notifications'] } },
    select: { key: true, value: true },
  }), getEffectiveMaintenanceSettings()])
  return toPublicStoreSettings({ ...Object.fromEntries(rows.map(({ key, value }) => [key, value])), notifications })
}
