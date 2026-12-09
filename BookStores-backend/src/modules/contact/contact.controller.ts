import type { RequestHandler } from 'express'
import { contactInputSchema } from './contact.schemas.js'
import { createContactMessage, listContactMessages } from './contact.service.js'

export const contactController = {
  submit: (async (req, res) => { const input = contactInputSchema.parse(req.body); const message = await createContactMessage(input); res.status(201).json({ success: true, data: { id: message.id, createdAt: message.createdAt }, message: 'Tin nhắn đã được ghi nhận.' }) }) satisfies RequestHandler,
  adminList: (async (_req, res) => { const items = await listContactMessages(); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
}
