import type { RequestHandler } from 'express'
import { getEffectiveMaintenanceSettings } from './maintenance-state.service.js'

export const maintenanceModeGuard: RequestHandler = async (req, res, next) => {
  if (req.user?.role === 'ADMIN') {
    next()
    return
  }

  try {
    const settings = await getEffectiveMaintenanceSettings()
    if (settings.maintenanceMode === true) {
      res.status(503).json({
        success: false,
        code: 'MAINTENANCE_MODE',
        message: 'Hệ thống đang bảo trì, vui lòng quay lại sau',
      })
      return
    }
    next()
  } catch (error) {
    next(error)
  }
}
