import { OrderStatus, PaymentMethod, PaymentStatus } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { shippingService, type ShippingOrderRecord } from '../../services/shipping.service.js'

const pendingShipments = new Map<string, Promise<string | null>>()

export async function createShippingForOrder(orderId: string): Promise<string | null> {
  const running = pendingShipments.get(orderId)
  if (running) return running
  const task = (async () => {
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
    if (!order || order.status === OrderStatus.CANCELLED || (order.paymentMethod === PaymentMethod.VNPAY && order.paymentStatus !== PaymentStatus.PAID)) return null
    if (order.trackingCode) return order.trackingCode
    const shipment = await shippingService.create(order as ShippingOrderRecord)
    if (!shipment?.trackingCode) return null
    const saved = await prisma.order.updateMany({ where: { id: order.id, trackingCode: null, status: { not: OrderStatus.CANCELLED } }, data: { carrierName: order.shippingProvider, trackingCode: shipment.trackingCode, shippingTrackingUrl: shipment.trackingUrl } })
    return saved.count ? shipment.trackingCode : null
  })().finally(() => pendingShipments.delete(orderId))
  pendingShipments.set(orderId, task)
  return task
}

export async function cancelShippingForOrder(order: { shippingProvider?: string; carrierName: string | null; trackingCode: string | null }) {
  await shippingService.cancel(order.shippingProvider || order.carrierName || 'GHN', order.trackingCode)
}

// Kept as a compatibility export for older internal callers.
export const createGhnShipmentForOrder = createShippingForOrder
export const cancelGhnShipment = cancelShippingForOrder
