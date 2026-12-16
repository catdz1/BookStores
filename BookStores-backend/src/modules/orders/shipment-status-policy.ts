import { HttpError } from '../../lib/http-error.js'

const integratedProviders = new Set(['GHN', 'LALAMOVE', 'AHAMOVE'])

export function assertShipmentReadyForHandoff(input: {
  provider: string
  shipmentStatus: string
  trackingCode: string | null
  manualTrackingCode?: string
}) {
  const manualCode = input.manualTrackingCode?.trim()
  if (manualCode && !/^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/.test(manualCode)) {
    throw new HttpError(400, 'Mã vận đơn thủ công không đúng định dạng.', 'INVALID_MANUAL_TRACKING_CODE')
  }
  if (integratedProviders.has(input.provider) && (input.shipmentStatus !== 'CREATED' || !input.trackingCode) && !manualCode) {
    throw new HttpError(400, 'Cần tạo vận đơn thành công trước khi xác nhận đã bàn giao cho đơn vị vận chuyển.', 'SHIPMENT_NOT_CREATED')
  }
}
