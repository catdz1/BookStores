import { z } from 'zod'

export const newsletterInputSchema = z.object({
  email: z.string().trim().max(254).email().transform((email) => email.toLowerCase()),
})
