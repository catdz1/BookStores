import { prisma } from '../../lib/prisma.js'

export function createContactMessage(input: { name: string; email: string; subject: string; message: string }) {
  return prisma.contactMessage.create({ data: input })
}

export function listContactMessages() {
  return prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })
}
