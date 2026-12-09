import { z } from 'zod'

export const wishlistToggleSchema = z.object({ bookId: z.string().trim().min(1).max(64) })

export function toggleWishlistAction(hasExisting: boolean): 'ADD' | 'REMOVE' {
  return hasExisting ? 'REMOVE' : 'ADD'
}
