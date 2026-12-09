import type { RequestHandler } from 'express'
import { listWishlistForUser, toggleWishlistForUser } from './wishlist.service.js'
import { wishlistToggleSchema } from './wishlist.schemas.js'

export const wishlistController = {
  list: (async (req, res) => {
    const items = await listWishlistForUser(req.user!.id)
    res.json({ success: true, data: { items } })
  }) satisfies RequestHandler,
  toggle: (async (req, res) => {
    const { bookId } = wishlistToggleSchema.parse(req.body)
    const result = await toggleWishlistForUser(req.user!.id, bookId)
    res.json({ success: true, data: result })
  }) satisfies RequestHandler,
}
