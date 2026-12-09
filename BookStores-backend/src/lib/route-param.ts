import type { Request } from 'express'
import { HttpError } from './http-error.js'

export function routeParam(req: Request, name: string) {
  const value = req.params[name]
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(400, 'Tham số đường dẫn không hợp lệ.', 'INVALID_ROUTE_PARAMETER')
  return value
}
