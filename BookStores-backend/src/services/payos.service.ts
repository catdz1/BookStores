import { PayOS } from '@payos/node'
import { env, hasPayosConfig } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

let client: PayOS | null = null

export function getPayosClient() {
  if (!hasPayosConfig()) throw new HttpError(503, 'Thanh toán trực tuyến chưa được cấu hình.', 'PAYOS_NOT_CONFIGURED')
  if (!client) client = new PayOS({ clientId: env.PAYOS_CLIENT_ID!, apiKey: env.PAYOS_API_KEY!, checksumKey: env.PAYOS_CHECKSUM_KEY! })
  return client
}

export async function createPayosLink(input: {
  orderCode: number
  amount: number
  orderNumber: string
  items: Array<{ name: string; quantity: number; price: number }>
  recipient: string
  phone: string
  address: string
  email: string
  expiresAt: number
}) {
  const returnUrl = new URL(`/payment/return?orderCode=${input.orderCode}`, env.FRONTEND_URL).toString()
  const cancelUrl = new URL(`/payment/cancel?orderCode=${input.orderCode}`, env.FRONTEND_URL).toString()
  return getPayosClient().paymentRequests.create({
    orderCode: input.orderCode,
    amount: input.amount,
    description: input.orderNumber,
    items: input.items.map((item) => ({ name: item.name.slice(0, 100), quantity: item.quantity, price: item.price })),
    cancelUrl,
    returnUrl,
    buyerName: input.recipient.slice(0, 100),
    buyerEmail: input.email.slice(0, 254),
    buyerPhone: input.phone.slice(0, 20),
    buyerAddress: input.address.slice(0, 255),
    expiredAt: input.expiresAt,
  })
}

export function verifyPayosWebhook(payload: Parameters<ReturnType<typeof getPayosClient>['webhooks']['verify']>[0]) {
  return getPayosClient().webhooks.verify(payload)
}
