import { randomInt } from 'node:crypto'

export function generateTrackingCode(carrier: string) {
  return `${carrier}${Array.from({ length: 12 }, () => randomInt(0, 10)).join('')}`
}

export function initialShipmentFields(carrierName: string) {
  return { carrierName, trackingCode: generateTrackingCode(carrierName) }
}
