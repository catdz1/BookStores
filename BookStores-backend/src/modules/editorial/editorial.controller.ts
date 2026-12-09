import type { RequestHandler } from 'express'
import { routeParam } from '../../lib/route-param.js'
import { getEditorialPost, listEditorialPosts, parseEditorialCategory } from './editorial.service.js'

export const editorialController = {
  list: (async (req, res) => {
    const result = await listEditorialPosts(parseEditorialCategory(req.query.category))
    res.json({ success: true, data: result })
  }) satisfies RequestHandler,
  detail: (async (req, res) => {
    const result = await getEditorialPost(routeParam(req, 'slug'))
    res.json({ success: true, data: result })
  }) satisfies RequestHandler,
}
