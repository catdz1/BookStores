import { prisma } from '../../lib/prisma.js'
import { HttpError } from '../../lib/http-error.js'
import { z } from 'zod'

type SluggedPost = { featuredBookSlugs: string[] }
type SluggedBook = { slug: string }

export function attachMentionedBooks<P extends SluggedPost, B extends SluggedBook>(posts: P[], books: B[]) {
  const booksBySlug = new Map(books.map((book) => [book.slug, book]))
  return posts.map((post) => ({ ...post, mentionedBooks: post.featuredBookSlugs.map((slug) => booksBySlug.get(slug)).filter((book): book is B => Boolean(book)) }))
}

export async function listEditorialPosts(category?: string) {
  const where = { publishedAt: { lte: new Date() }, ...(category ? { category } : {}) }
  const posts = await prisma.editorialPost.findMany({ where, orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }] })
  const bookSlugs = [...new Set(posts.flatMap((post) => post.featuredBookSlugs))]
  const books = bookSlugs.length ? await prisma.book.findMany({ where: { active: true, slug: { in: bookSlugs } }, include: { category: { select: { id: true, name: true, slug: true } } } }) : []
  const items = attachMentionedBooks(posts, books)
  const featured = items.find((post) => post.isFeatured) ?? null
  const mentionedBooks = [...new Map(items.flatMap((post) => post.mentionedBooks).map((book) => [book.slug, book])).values()]
  return { featured, items, mentionedBooks }
}

export async function getEditorialPost(slug: string) {
  const post = await prisma.editorialPost.findFirst({ where: { slug, publishedAt: { lte: new Date() } } })
  if (!post) throw new HttpError(404, 'Không tìm thấy bài viết.', 'EDITORIAL_NOT_FOUND')
  const books = post.featuredBookSlugs.length ? await prisma.book.findMany({ where: { active: true, slug: { in: post.featuredBookSlugs } }, include: { category: { select: { id: true, name: true, slug: true } } } }) : []
  const [postWithBooks] = attachMentionedBooks([post], books)
  return { post: postWithBooks!, mentionedBooks: postWithBooks!.mentionedBooks }
}

export function parseEditorialCategory(value: unknown) {
  return z.object({ category: z.string().trim().min(1).max(80).optional() }).parse({ category: value }).category
}
