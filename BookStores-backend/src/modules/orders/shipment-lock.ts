import type { Prisma } from '../../generated/prisma/client.js'

type ClaimArgs = { where: Prisma.OrderWhereInput; data: Prisma.OrderUpdateManyMutationInput }
const STALE_PENDING_MS = 2 * 60_000

export async function claimShipmentCreation(
  orderId: string,
  updateMany: (args: ClaimArgs) => Promise<{ count: number }>,
  now = new Date(),
) {
  const staleBefore = new Date(now.getTime() - STALE_PENDING_MS)
  const result = await updateMany({
    where: {
      id: orderId,
      trackingCode: null,
      status: { not: 'CANCELLED' },
      OR: [
        { shipmentStatus: { in: ['NOT_CREATED', 'FAILED'] } },
        { shipmentStatus: 'PENDING', OR: [{ shipmentAttemptedAt: { lt: staleBefore } }, { shipmentAttemptedAt: null }] },
      ],
    },
    data: { shipmentStatus: 'PENDING', shipmentAttemptedAt: now, shipmentError: null },
  })
  return result.count === 1
}
