import type { ShipmentStatus } from '../../generated/prisma/client.js'

type ClaimArgs = {
  where: { id: string; trackingCode: null; status: { not: 'CANCELLED' }; shipmentStatus: { in: ShipmentStatus[] } }
  data: { shipmentStatus: 'PENDING'; shipmentError: null }
}

export async function claimShipmentCreation(
  orderId: string,
  updateMany: (args: ClaimArgs) => Promise<{ count: number }>,
) {
  const result = await updateMany({
    where: { id: orderId, trackingCode: null, status: { not: 'CANCELLED' }, shipmentStatus: { in: ['NOT_CREATED', 'FAILED'] } },
    data: { shipmentStatus: 'PENDING', shipmentError: null },
  })
  return result.count === 1
}
