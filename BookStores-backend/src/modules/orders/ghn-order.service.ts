import { OrderStatus, PaymentMethod, PaymentStatus, ShipmentStatus } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { shippingService, type ShippingOrderRecord } from '../../services/shipping.service.js'
import { persistShipmentAttempt } from './shipment-attempt.js'

const pendingShipments = new Map<string, Promise<string | null>>()

export async function createShippingForOrder(orderId: string): Promise<string | null> {
  const running = pendingShipments.get(orderId)
  if (running) return running
  const task = (async () => {
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
    if (!order || order.status === OrderStatus.CANCELLED || (order.paymentMethod === PaymentMethod.VNPAY && order.paymentStatus !== PaymentStatus.PAID)) return null
    if (order.trackingCode && order.shipmentStatus === ShipmentStatus.CREATED) return order.trackingCode
    const claimed = await prisma.order.updateMany({ where: { id: order.id, trackingCode: null, status: { not: OrderStatus.CANCELLED }, shipmentStatus: { in: [ShipmentStatus.NOT_CREATED, ShipmentStatus.FAILED] } }, data: { shipmentStatus: ShipmentStatus.PENDING, shipmentError: null } })
    if (claimed.count !== 1) return null
    return persistShipmentAttempt({
      create: () => shippingService.create(order as ShippingOrderRecord),
      markCreated: async (shipment) => {
        const saved = await prisma.order.updateMany({ where: { id: order.id, trackingCode: null, shipmentStatus: ShipmentStatus.PENDING, status: { not: OrderStatus.CANCELLED } }, data: { carrierName: order.shippingProvider, trackingCode: shipment.trackingCode, shippingTrackingUrl: shipment.trackingUrl, shipmentStatus: ShipmentStatus.CREATED, shipmentError: null } })
        return saved.count === 1
      },
      markFailed: async (message) => {
        await prisma.order.updateMany({ where: { id: order.id, trackingCode: null, shipmentStatus: ShipmentStatus.PENDING }, data: { shipmentStatus: ShipmentStatus.FAILED, shipmentError: message } })
        console.error(`[${order.shippingProvider}] Shipment creation failed for order ${order.orderNumber}: ${message}`)
      },
    })
  })().finally(() => pendingShipments.delete(orderId))
  pendingShipments.set(orderId, task)
  return task
}

export async function cancelShippingForOrder(order: { shippingProvider?: string; carrierName: string | null; trackingCode: string | null }) {
  await shippingService.cancel(order.shippingProvider || order.carrierName || 'GHN', order.trackingCode)
}

export const createGhnShipmentForOrder = createShippingForOrder
export const cancelGhnShipment = cancelShippingForOrder