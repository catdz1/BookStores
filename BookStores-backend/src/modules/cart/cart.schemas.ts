import { z } from 'zod'

export const cartItemSchema = z.object({ bookId: z.string().min(1), quantity: z.number().int().min(1).max(99) })
export const syncCartSchema = z.object({ items: z.array(cartItemSchema).max(50) })
