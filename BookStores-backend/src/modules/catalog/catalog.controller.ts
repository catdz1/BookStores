import type { RequestHandler } from 'express'
import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { categoryInputSchema, bookInputSchema } from './catalog.schemas.js'
import { addReviewMetrics, getBestSellers, getBookBySlug, listBooks, slugify } from './catalog.service.js'
import { routeParam } from '../../lib/route-param.js'

export const catalogController = {
  list: (async (req, res) => { res.json({ success: true, data: await listBooks(new URLSearchParams(req.query as Record<string, string>)) }) }) satisfies RequestHandler,
  featured: (async (_req, res) => { const books = await prisma.book.findMany({ where: { active: true, featured: true }, include: { category: true }, take: 8, orderBy: { createdAt: 'desc' } }); const items = await addReviewMetrics(books); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  bestSellers: (async (_req, res) => { const items = await getBestSellers(); res.json({ success: true, data: { items } }) }) satisfies RequestHandler,
  categories: (async (req, res) => {
    const menuOnly = req.query.menuOnly === 'true'
    const items = await prisma.category.findMany({ where: { active: true, ...(menuOnly ? { showInMenu: true } : {}) }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { books: { where: { active: true } } } } } })
    res.json({ success: true, data: { items } })
  }) satisfies RequestHandler,
  detail: (async (req, res) => { res.json({ success: true, data: { book: await getBookBySlug(routeParam(req, 'slug')) } }) }) satisfies RequestHandler,
  adminList: (async (req, res) => {
    const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0,100) : undefined
    const items = await prisma.book.findMany({ where: search ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { author: { contains: search, mode: 'insensitive' } }, { isbn: { contains: search, mode: 'insensitive' } }] } : {}, include: { category: { select: { id: true, name: true, slug: true } } }, orderBy: { updatedAt: 'desc' }, take: 300 })
    res.json({ success: true, data: { items } })
  }) satisfies RequestHandler,
  createBook: (async (req, res) => {
    const input = bookInputSchema.parse(req.body)
    const category = await prisma.category.findUnique({ where: { id: input.categoryId } })
    if (!category) throw new HttpError(400, 'Danh mục không tồn tại.', 'INVALID_CATEGORY')
    const slug = slugify(input.title)
    const book = await prisma.book.create({ data: { ...input, isbn: input.isbn || null, slug, status: !input.active ? 'HIDDEN' : input.stock === 0 ? 'OUT_OF_STOCK' : 'ACTIVE' } })
    res.status(201).json({ success: true, data: { book } })
  }) satisfies RequestHandler,
  updateBook: (async (req, res) => {
    const input = bookInputSchema.partial().parse(req.body)
    if (input.categoryId && !await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } })) throw new HttpError(400, 'Danh mục không tồn tại.', 'INVALID_CATEGORY')
    const id = routeParam(req, 'id')
    const existing = await prisma.book.findUniqueOrThrow({ where: { id }, select: { status: true, stock: true } })
    const nextStock = input.stock ?? existing.stock
    const status = input.active === false ? 'HIDDEN' : input.active === true ? nextStock === 0 ? 'OUT_OF_STOCK' : 'ACTIVE' : nextStock === 0 ? existing.status === 'HIDDEN' ? 'HIDDEN' : 'OUT_OF_STOCK' : existing.status === 'OUT_OF_STOCK' ? 'ACTIVE' : undefined
    const book = await prisma.book.update({ where: { id }, data: { ...input, ...(status ? { status, active: status !== 'HIDDEN' } : {}), ...(input.title ? { slug: slugify(input.title) } : {}), ...(input.isbn === '' ? { isbn: null } : {}) } })
    res.json({ success: true, data: { book } })
  }) satisfies RequestHandler,
  adjustStock: (async (req, res) => {
    const input = zStockSchema.parse(req.body)
    const id = routeParam(req, 'id')
    const existing = await prisma.book.findUniqueOrThrow({ where: { id }, select: { status: true } })
    const status = existing.status === 'HIDDEN' ? 'HIDDEN' : input.stock === 0 ? 'OUT_OF_STOCK' : existing.status === 'OUT_OF_STOCK' ? 'ACTIVE' : existing.status
    const book = await prisma.book.update({ where: { id }, data: { stock: input.stock, status } })
    res.json({ success: true, data: { id: book.id, stock: book.stock } })
  }) satisfies RequestHandler,
  archiveBook: (async (req, res) => { await prisma.book.update({ where: { id: routeParam(req, 'id') }, data: { active: false, status: 'HIDDEN' } }); res.json({ success: true, data: { archived: true } }) }) satisfies RequestHandler,
  createCategory: (async (req, res) => { const input = categoryInputSchema.parse(req.body); const category = await prisma.category.create({ data: { ...input, slug: slugify(input.name) } }); res.status(201).json({ success: true, data: { category } }) }) satisfies RequestHandler,
  updateCategory: (async (req, res) => { const input = categoryInputSchema.partial().parse(req.body); const category = await prisma.category.update({ where: { id: routeParam(req, 'id') }, data: { ...input, ...(input.name ? { slug: slugify(input.name) } : {}) } }); res.json({ success: true, data: { category } }) }) satisfies RequestHandler,
}

import { z } from 'zod'
const zStockSchema = z.object({ stock: z.number().int().min(0).max(1_000_000) })
