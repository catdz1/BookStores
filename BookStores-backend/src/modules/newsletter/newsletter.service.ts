import { prisma } from '../../lib/prisma.js'

export async function subscribeToNewsletter(email: string) {
  await prisma.newsletterSubscriber.upsert({ where: { email }, update: {}, create: { email } })
  return { subscribed: true as const }
}
