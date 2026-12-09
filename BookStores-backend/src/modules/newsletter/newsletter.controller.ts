import type { RequestHandler } from 'express'
import { newsletterInputSchema } from './newsletter.schemas.js'
import { subscribeToNewsletter } from './newsletter.service.js'

export const newsletterController = {
  subscribe: (async (req, res) => {
    const { email } = newsletterInputSchema.parse(req.body)
    const result = await subscribeToNewsletter(email)
    res.status(200).json({ success: true, data: result })
  }) satisfies RequestHandler,
}
