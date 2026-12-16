import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { PaymentMethod, Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'

test('PostgreSQL enforces idempotency uniqueness and rolls back transactions', async () => {
  const suffix = randomUUID()
  const user = await prisma.user.create({ data: { email: `ci-${suffix}@example.test`, fullName: 'CI Integration User' } })
  const idempotencyKey = `ci-${suffix}`

  const orderData = (orderNumber: string, key: string | null) => ({
    orderNumber,
    userId: user.id,
    ...(key ? { idempotencyKey: key, idempotencyHash: 'a'.repeat(64) } : {}),
    paymentMethod: PaymentMethod.COD,
    subtotalVnd: 100_000,
    shippingVnd: 0,
    totalVnd: 100_000,
    recipient: 'CI Recipient',
    phone: '0900000000',
    province: 'Ha Noi',
    district: 'Cau Giay',
    ward: 'Dich Vong',
    street: '12 Test Street',
  })

  try {
    const created = await prisma.order.create({ data: orderData(`CI-${suffix}-1`, idempotencyKey) })
    await assert.rejects(
      prisma.order.create({ data: orderData(`CI-${suffix}-2`, idempotencyKey) }),
      (error) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002',
    )

    const rolledBackNumber = `CI-${suffix}-ROLLBACK`
    await assert.rejects(prisma.$transaction(async (tx) => {
      await tx.order.create({ data: orderData(rolledBackNumber, null) })
      throw new Error('intentional rollback')
    }), /intentional rollback/)
    assert.equal(await prisma.order.findUnique({ where: { orderNumber: rolledBackNumber } }), null)
    assert.equal(await prisma.order.findUnique({ where: { id: created.id } }).then((order) => order?.id), created.id)
  } finally {
    await prisma.order.deleteMany({ where: { userId: user.id } })
    await prisma.user.delete({ where: { id: user.id } })
    await prisma.$disconnect()
  }
})
