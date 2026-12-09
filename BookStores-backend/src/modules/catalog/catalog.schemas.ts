import { z } from 'zod'

const optionalQueryNumber = (minimum: number, maximum?: number) => z.preprocess(
  (value) => value === '' || value == null ? undefined : value,
  z.coerce.number().finite().min(minimum).max(maximum ?? Number.MAX_SAFE_INTEGER).optional(),
)

export const catalogQuerySchema = z.object({
  category: z.string().trim().min(1).max(100).optional(),
  search: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  minPrice: optionalQueryNumber(0),
  maxPrice: optionalQueryNumber(0),
  minRating: optionalQueryNumber(1, 5),
  language: z.string().trim().min(1).max(40).optional(),
  format: z.string().trim().min(1).max(40).optional(),
  sort: z.preprocess((value) => {
    const aliases: Record<string, string> = { 'price-asc': 'price_asc', 'price-desc': 'price_desc', created: 'newest', title: 'title_asc' }
    return aliases[String(value)] ?? value
  }, z.enum(['newest', 'price_asc', 'price_desc', 'rating_desc', 'bestselling', 'title_asc']).default('newest')),
  page: optionalQueryNumber(1, 1_000_000),
  limit: optionalQueryNumber(1, 48),
}).superRefine((query, context) => {
  if (query.minPrice != null && query.maxPrice != null && query.minPrice > query.maxPrice) {
    context.addIssue({ code: 'custom', path: ['maxPrice'], message: 'Maximum price must not be lower than minimum price.' })
  }
}).transform((query) => ({ ...query, search: query.search || query.q || undefined }))

export type CatalogQuery = z.infer<typeof catalogQuerySchema>

export function buildBookWhere(query: CatalogQuery) {
  return {
    active: true,
    ...(query.category ? { category: { slug: query.category, active: true } } : {}),
    ...(query.search ? { OR: [
      { title: { contains: query.search, mode: 'insensitive' as const } },
      { author: { contains: query.search, mode: 'insensitive' as const } },
      { isbn: { contains: query.search, mode: 'insensitive' as const } },
    ] } : {}),
    ...(query.language ? { language: query.language } : {}),
    ...(query.format ? { format: query.format } : {}),
  }
}

export const bookInputSchema = z.object({
  title: z.string().trim().min(1).max(240),
  author: z.string().trim().min(1).max(160),
  publisher: z.string().trim().max(200).optional().nullable(),
  isbn: z.string().trim().max(32).optional().nullable(),
  language: z.string().trim().min(1).max(40).default('Tiếng Việt'),
  format: z.string().trim().min(1).max(40).default('Bìa mềm'),
  publishedYear: z.number().int().min(1000).max(2100).optional().nullable(),
  description: z.string().trim().min(1).max(10_000),
  coverUrl: z.string().url().optional().nullable(),
  cloudinaryId: z.string().max(255).optional().nullable(),
  priceVnd: z.number().int().positive().max(100_000_000),
  compareAtVnd: z.number().int().positive().max(100_000_000).optional().nullable(),
  stock: z.number().int().min(0).max(1_000_000),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  categoryId: z.string().min(1),
})

export const categoryInputSchema = z.object({ name: z.string().trim().min(2).max(100), summary: z.string().trim().max(500).optional().nullable(), active: z.boolean().default(true) })
