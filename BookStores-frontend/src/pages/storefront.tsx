import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, BookOpen, Check, ChevronDown, Heart, Minus, PackageCheck, Plus, RotateCcw, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Star } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { catalogApi, wishlistApi } from '../features/api'
import { useAuth } from '../features/auth/auth-context'
import { useAddToCart } from '../features/cart/use-add-to-cart'
import { BookCard } from '../components/catalog/book-card'
import { ReviewSection } from '../components/catalog/review-section'
import { RatingSummary } from '../components/catalog/rating-summary'
import { BookCover } from '../components/ui/book-cover'
import { Button } from '../components/ui/button'
import { Notice } from '../components/ui/notice'
import { Input } from '../components/ui/input'
import { getApiErrorMessage } from '../lib/api-client'
import { effectiveBookPrice, money, type Book } from '../types'
import { NewsletterSignup } from '../components/content/newsletter-signup'

export function HomePage() {
  const categories = useQuery({ queryKey: ['catalog', 'categories'], queryFn: () => catalogApi.categories() })
  const bestSellers = useQuery({ queryKey: ['catalog', 'best-sellers'], queryFn: catalogApi.bestSellers })
  const featured = useQuery({ queryKey: ['catalog', 'featured'], queryFn: catalogApi.featured })
  const newest = useQuery({ queryKey: ['catalog', 'newest'], queryFn: () => catalogApi.list(new URLSearchParams({ sort: 'newest', limit: '8' })) })
  const focusCategories = (categories.data ?? []).slice(0, 4)
  const freshBooks = newest.data?.items ?? []
  const highlighted = [...(featured.data ?? []), ...freshBooks.filter((book) => !(featured.data ?? []).some((item) => item.id === book.id))].slice(0, 8)

  return <main>
    <section className="px-4 pb-8 pt-5 sm:px-8 sm:pt-8 lg:px-10">
      <div className="relative mx-auto grid max-w-[1440px] overflow-hidden rounded-2xl border border-[#d6c7b2] bg-gradient-to-br from-card to-[#f5ede0] shadow-[0_18px_50px_-38px_rgba(68,39,19,.3)] lg:min-h-[500px] lg:grid-cols-[1.02fr_.98fr]">
        <div className="relative z-10 flex animate-fade-up flex-col justify-center px-6 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.22em] text-primary"><span className="h-px w-8 bg-primary"/>Hiệu Sách Văn Chương</p>
          <h1 className="mt-5 max-w-xl text-[42px] leading-[1.08] tracking-[-.035em] sm:text-6xl lg:text-[68px]">Những câu chuyện <span className="italic text-primary">đợi được mở ra.</span></h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-muted sm:text-base">Một tủ sách được tuyển chọn cho những giờ đọc yên tĩnh, những ý tưởng ở lại và các thế giới ta chưa từng đặt chân đến.</p>
          <div className="mt-8"><Button asChild size="large" className="min-h-12 px-6"><Link to="/books">Khám phá Tủ sách <ArrowRight size={17}/></Link></Button></div>
          <p className="mt-8 text-xs text-muted">{categories.data?.length ?? 0} mảng sách · Một tủ sách cho nhiều hành trình</p>
        </div>
        <div className="relative min-h-[300px] overflow-hidden lg:min-h-full">
          <img src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1400&q=85" alt="Không gian đọc sách ấm áp với những kệ sách cao" className="absolute inset-0 size-full object-cover" fetchPriority="high"/>
          <div className="absolute inset-0 bg-gradient-to-t from-[#231b15]/55 via-[#231b15]/5 to-transparent lg:bg-gradient-to-r lg:from-[#e7dcc8]/15 lg:via-transparent lg:to-[#231b15]/15"/>
          <div className="absolute bottom-5 left-5 flex items-center gap-3 rounded-xl border border-white/50 bg-card/90 p-3 shadow-[0_8px_24px_rgba(28,25,23,.1)] backdrop-blur sm:bottom-8 sm:left-8 sm:p-4"><div className="grid size-10 place-items-center rounded-lg bg-primary text-white"><BookOpen size={18}/></div><div><p className="font-display text-base">Một khoảng lặng cho riêng bạn</p><p className="mt-0.5 text-[10px] text-muted">Mở sách, để câu chuyện dẫn đường</p></div></div>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-primary">Bắt đầu từ một chủ đề</p><h2 className="mt-2 text-3xl sm:text-4xl">Tủ sách tuyển chọn</h2></div><Link to="/books" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover">Xem tất cả <ArrowRight size={16}/></Link></div>
      {categories.isError && <Notice tone="error">Chưa tải được danh mục sách. Vui lòng thử lại sau ít phút.</Notice>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{focusCategories.map((category, index) => <Link key={category.id} to={`/books?category=${category.slug}`} className="group flex min-h-52 animate-fade-up flex-col justify-between rounded-2xl border border-[#d6c7b2] bg-gradient-to-br from-card to-[#f5ede0] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#9a4608]/45 hover:shadow-[0_12px_28px_-20px_rgba(68,39,19,.3)] sm:p-6"><span className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[.16em] text-muted"><span>{String(index + 1).padStart(2, '0')} / {String(focusCategories.length).padStart(2, '0')}</span><ArrowRight size={16} className="text-primary transition-transform duration-200 group-hover:translate-x-1"/></span><div><h3 className="font-display text-xl leading-snug sm:text-[22px]">{category.name}</h3><p className="mt-2 text-xs leading-5 text-muted">{category.summary || category.description || 'Khám phá những cuốn sách được tuyển chọn trong tủ sách này.'}</p><p className="mt-3 text-[10px] text-primary">{category._count?.books ?? 0} đầu sách</p></div></Link>)}</div>
    </section>

    <section className="border-y border-border bg-card/70">
      <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16 lg:px-10"><SectionHeading eyebrow="Được độc giả chọn đọc" title="Sách bán chạy nhất" linkTo="/books?sort=bestselling" linkText="Khám phá thêm"/>
        {bestSellers.isLoading ? <BookGridSkeleton/> : bestSellers.isError ? <Notice tone="error">Không tải được sách bán chạy.</Notice> : bestSellers.data?.length ? <BookGrid books={bestSellers.data}/> : <p className="border border-border bg-subtle p-6 text-sm text-muted rounded-xl">Chưa có đầu sách để hiển thị.</p>}
      </div>
    </section>

    <section className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16 lg:px-10"><SectionHeading eyebrow="Mới và đáng đọc" title="Sách nổi bật & mới về" linkTo="/books?sort=newest" linkText="Xem toàn bộ"/>
      {(featured.isLoading || newest.isLoading) ? <BookGridSkeleton/> : featured.isError || newest.isError ? <Notice tone="error">Không tải được sách. Vui lòng thử lại sau ít phút.</Notice> : highlighted.length ? <BookGrid books={highlighted}/> : <p className="border border-border bg-subtle p-6 text-sm text-muted rounded-xl">Tủ sách đang được cập nhật.</p>}
    </section>

    <NewsletterSignup/>
  </main>
}

function SectionHeading({ eyebrow, title, linkTo, linkText }: { eyebrow: string; title: string; linkTo: string; linkText: string }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-primary">{eyebrow}</p><h2 className="mt-2 text-3xl sm:text-4xl">{title}</h2></div><Link to={linkTo} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover">{linkText}<ArrowRight size={16}/></Link></div>
}

function BookGrid({ books }: { books: Book[] }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-4">{books.map((book) => <BookCard key={book.id} book={book}/>)}</div>
}

function BookGridSkeleton() {
  return <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="animate-pulse"><div className="aspect-[3/4] bg-subtle"/><div className="mt-4 h-3 w-2/3 bg-subtle rounded-xl"/><div className="mt-2 h-5 w-full bg-subtle rounded-xl"/><div className="mt-3 h-4 w-1/3 bg-subtle rounded-xl"/></div>)}</div>
}

export function BooksPage() {
  const [params, setParams] = useSearchParams()
  const resultsRef = useRef<HTMLElement>(null)
  const [filters, setFilters] = useState({ minPrice: params.get('minPrice') ?? '', maxPrice: params.get('maxPrice') ?? '' })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const query = useQuery({ queryKey: ['catalog', params.toString()], queryFn: () => catalogApi.list(params) })
  const categories = useQuery({ queryKey: ['catalog', 'categories'], queryFn: () => catalogApi.categories() })
  const activeCategory = params.get('category') ?? ''
  const search = params.get('search') ?? ''
  useEffect(() => setFilters({ minPrice: params.get('minPrice') ?? '', maxPrice: params.get('maxPrice') ?? '' }), [params])
  const update = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); if (key !== 'page') next.set('page', '1'); setParams(next) }
  const setRange = (min: string, max: string) => { setFilters({ minPrice: min, maxPrice: max }); const next = new URLSearchParams(params); if (min) next.set('minPrice', min); else next.delete('minPrice'); if (max) next.set('maxPrice', max); else next.delete('maxPrice'); next.set('page', '1'); setParams(next) }
  const applyPrice = (event: FormEvent) => { event.preventDefault(); setRange(filters.minPrice, filters.maxPrice) }
  const clearFilters = () => { setFilters({ minPrice: '', maxPrice: '' }); setParams(search ? { search } : {}) }
  const clearFiltersKeepSearch = () => { setFilters({ minPrice: '', maxPrice: '' }); setParams({ search }) }
  const pageParam = params.get('page')
  useEffect(() => { if (pageParam) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [pageParam])
  const activeCount = ['category', 'minPrice', 'maxPrice', 'minRating', 'language', 'format'].filter((key) => params.has(key)).length
  const categoryFilters: Array<[string, string]> = [['', 'Tất cả thể loại'], ...(categories.data ?? []).map((category): [string, string] => [category.slug, category.name])]
  return <main className="mx-auto min-h-[65vh] max-w-[1440px] px-5 py-8 sm:px-8 sm:py-12 lg:px-10">
    <header className="mb-8 border-b border-border pb-6"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-primary">Hiệu Sách Văn Chương · Tủ sách</p><h1 className="mt-2 text-4xl sm:text-5xl">{activeCategory ? categories.data?.find((item) => item.slug === activeCategory)?.name ?? 'Tủ sách tuyển chọn' : search ? 'Kết quả tìm kiếm' : 'Tất cả sách'}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Tìm một câu chuyện mới trong bộ sưu tập văn học, lịch sử, trinh thám và giả tưởng.</p></header>
    <div className="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:gap-10">
      <aside className="rounded-2xl border border-[#d6c7b2] bg-[#faf6ee] p-5 shadow-[0_8px_24px_-12px_rgba(35,27,21,0.1)] lg:sticky lg:top-28" aria-label="Bộ lọc sách">
        <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} className="flex min-h-12 w-full items-center justify-between px-4 text-sm font-semibold lg:hidden"><span className="inline-flex items-center gap-2"><SlidersHorizontal size={16}/>Bộ lọc {activeCount > 0 && <span className="grid size-5 place-items-center bg-primary text-[10px] text-white rounded-xl">{activeCount}</span>}</span><ChevronDown size={16} className={filtersOpen ? 'rotate-180' : ''}/></button>
        <div className={`${filtersOpen ? 'block' : 'hidden'} border-t border-border p-4 lg:block lg:border-0 lg:p-0`}>
          <div className="mb-5 flex items-center justify-between"><h2 className="inline-flex items-center gap-2 font-display text-xl"><SlidersHorizontal size={17} className="text-primary"/>Lọc theo</h2>{activeCount > 0 && <button type="button" onClick={clearFilters} className="min-h-8 rounded-full border border-[#d6c7b2] bg-[#f2eadc]/70 px-3 text-[11px] font-semibold text-primary transition-colors hover:border-primary/40 hover:bg-[#f2eadc]">Đặt lại</button>}</div>
          <FilterSection title="Thể loại"><div className="grid gap-1">{categoryFilters.map(([slug, name]) => { const selected = activeCategory === slug; return <button type="button" key={slug || 'all'} aria-pressed={selected} onClick={() => update('category', selected && slug ? '' : slug)} className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition-colors ${selected ? 'border-[#9a4608]/30 bg-[#9a4608]/[0.12] font-semibold text-[#9a4608]' : 'border-transparent text-muted hover:bg-[#f2eadc]/80 hover:text-foreground'}`}><span>{name}</span>{selected && <Check size={15} className="shrink-0"/>}</button> })}</div>{categories.isError && <p className="px-2 text-xs text-red-700">Không tải được danh mục.</p>}</FilterSection>
          <FilterSection title="Khoảng giá"><div className="flex flex-wrap gap-2">{([['Dưới 100.000 ₫', '', '99999'], ['100.000 ₫ – 200.000 ₫', '100000', '200000'], ['Trên 200.000 ₫', '200001', '']] as const).map(([label, min, max]) => { const selected = Boolean(min || max) && (params.get('minPrice') ?? '') === min && (params.get('maxPrice') ?? '') === max; return <button key={label} type="button" aria-pressed={selected} onClick={() => setRange(min, max)} className={`min-h-9 rounded-xl border px-3 py-2 text-left text-[11px] transition-colors ${selected ? 'border-primary/35 bg-[#9a4608]/[0.12] font-semibold text-primary' : 'border-[#d6c7b2] bg-[#f2eadc]/55 text-muted hover:border-primary/30 hover:text-primary'}`}>{label}</button> })}</div><form onSubmit={applyPrice} className="mt-3 grid grid-cols-2 gap-2"><Input type="number" min="0" aria-label="Giá tối thiểu" placeholder="Từ (đ)" value={filters.minPrice} onChange={(event) => setFilters((state) => ({ ...state, minPrice: event.target.value }))} className="min-w-0 rounded-xl border-[#d6c7b2] bg-[#f2eadc]/60 px-3 text-sm"/><Input type="number" min="0" aria-label="Giá tối đa" placeholder="Đến (đ)" value={filters.maxPrice} onChange={(event) => setFilters((state) => ({ ...state, maxPrice: event.target.value }))} className="min-w-0 rounded-xl border-[#d6c7b2] bg-[#f2eadc]/60 px-3 text-sm"/><Button type="submit" variant="outline" size="small" className="col-span-2 rounded-xl">Áp dụng mức giá</Button></form></FilterSection>
          <FilterSection title="Đánh giá"><div className="grid gap-1">{([['5', '5 sao'], ['4', 'Từ 4 sao trở lên'], ['3', 'Từ 3 sao trở lên']] as const).map(([value, text]) => { const selected = params.get('minRating') === value; return <button type="button" key={value} aria-pressed={selected} onClick={() => update('minRating', selected ? '' : value)} className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${selected ? 'border-[#9a4608]/30 bg-[#9a4608]/[0.12] font-semibold text-primary' : 'border-transparent text-muted hover:bg-[#f2eadc]/80 hover:text-foreground'}`}><span className="inline-flex items-center gap-2"><span className="flex items-center gap-0.5" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} className={index < Number(value) ? 'fill-[#b07d3b] text-[#b07d3b]' : 'text-[#d6c7b2]'}/>)}</span><span>{text}</span></span>{selected && <Check size={14}/>}</button> })}</div></FilterSection>
          <FilterSection title="Ngôn ngữ"><div className="flex flex-wrap gap-2">{['Tiếng Việt', 'Tiếng Anh'].map((language) => { const selected = params.get('language') === language; return <button key={language} type="button" aria-pressed={selected} onClick={() => update('language', selected ? '' : language)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${selected ? 'border-primary/35 bg-[#9a4608]/[0.12] text-primary' : 'border-[#d6c7b2] bg-[#f2eadc]/60 text-muted hover:border-primary/30 hover:text-primary'}`}>{selected && <Check size={13}/>}{language}</button> })}</div></FilterSection>
          <FilterSection title="Định dạng"><div className="flex flex-wrap gap-2">{['Bìa mềm', 'Bìa cứng'].map((format) => { const selected = params.get('format') === format; return <button key={format} type="button" aria-pressed={selected} onClick={() => update('format', selected ? '' : format)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${selected ? 'border-primary/35 bg-[#9a4608]/[0.12] text-primary' : 'border-[#d6c7b2] bg-[#f2eadc]/60 text-muted hover:border-primary/30 hover:text-primary'}`}>{selected && <Check size={13}/>}{format}</button> })}</div></FilterSection>
        </div>
      </aside>
      <section ref={resultsRef} aria-label="Kết quả sách" className="min-w-0 scroll-mt-32">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div><p className="text-sm font-semibold">{query.data?.pagination.total ?? '…'} cuốn sách</p>{search && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Search size={13}/>Từ khóa: <span className="font-medium text-foreground">{search}</span></p>}</div><label className="flex min-h-10 items-center gap-2 text-xs text-muted">Sắp xếp<select aria-label="Sắp xếp sách" value={params.get('sort') ?? 'newest'} onChange={(event) => update('sort', event.target.value)} className="min-h-10 max-w-[190px] border border-border bg-card px-3 text-xs text-foreground focus:border-primary focus:outline-none rounded-xl"><option value="newest">Mới nhất</option><option value="bestselling">Bán chạy nhất</option><option value="price_asc">Giá tăng dần</option><option value="price_desc">Giá giảm dần</option><option value="rating_desc">Đánh giá cao nhất</option></select></label></div>
        {query.isError && <Notice tone="error">Không tải được sách. Vui lòng kiểm tra kết nối rồi thử lại.</Notice>}{query.isLoading ? <BookGridSkeleton/> : query.data?.items.length ? <BookGrid books={query.data.items}/> : <div className="border border-border bg-card px-5 py-14 text-center rounded-xl"><p className="font-display text-2xl">Chưa tìm thấy cuốn sách phù hợp.</p><p className="mt-2 text-sm text-muted">Thử thay đổi từ khóa hoặc bỏ bớt một vài bộ lọc nhé.</p><div className="mt-5 flex flex-wrap justify-center gap-2"><Button variant="outline" onClick={clearFilters}>Đặt lại tất cả</Button>{search && activeCount > 0 && <Button variant="secondary" onClick={clearFiltersKeepSearch}>Xóa bộ lọc (giữ từ khóa)</Button>}</div></div>}
        {query.data && query.data.pagination.pages > 1 && <nav aria-label="Phân trang" className="mt-10 flex flex-wrap items-center justify-center gap-2"><Button variant="outline" size="small" disabled={query.data.pagination.page <= 1} onClick={() => update('page', String(query.data!.pagination.page - 1))}>Trang trước</Button>{(() => { const current = query.data!.pagination.page; const total = query.data!.pagination.pages; const start = Math.max(1, Math.min(current - 2, total - 4)); return Array.from({ length: Math.min(5, total) }, (_, index) => start + index).map((page) => <Button key={page} variant={page === current ? 'primary' : 'outline'} size="small" aria-current={page === current ? 'page' : undefined} onClick={() => update('page', String(page))}>{page}</Button>) })()}<Button variant="outline" size="small" disabled={query.data.pagination.page >= query.data.pagination.pages} onClick={() => update('page', String(query.data!.pagination.page + 1))}>Trang sau</Button></nav>}
      </section>
    </div>
  </main>
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-t border-border py-4"><h3 className="mb-2 text-xs font-semibold uppercase tracking-[.12em]">{title}</h3>{children}</section>
}

type DetailTab = 'description' | 'publication' | 'reviews'

export function BookPage() {
  const { slug = '' } = useParams()
  const [tab, setTab] = useState<DetailTab>('description')
  const [quantity, setQuantity] = useState(1)
  const [cartMessage, setCartMessage] = useState('')
  const [cartError, setCartError] = useState('')
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()
  const query = useQuery({ queryKey: ['catalog', 'book', slug], queryFn: () => catalogApi.detail(slug), enabled: Boolean(slug) })
  const { addAsync, isPending } = useAddToCart()
  const wishlist = useQuery({ queryKey: ['wishlist'], queryFn: wishlistApi.list, enabled: Boolean(user), retry: false })
  const toggleWishlist = useMutation({ mutationFn: (bookId: string) => wishlistApi.toggle(bookId), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }) })
  useEffect(() => { setQuantity(1); setCartMessage(''); setCartError('') }, [slug])
  if (query.isLoading) return <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8"><div className="grid animate-pulse gap-8 md:grid-cols-[300px_minmax(0,1fr)]"><div className="mx-auto aspect-[3/4] w-full max-w-[260px] bg-subtle sm:max-w-[290px]"/><div className="h-96 bg-subtle rounded-xl"/></div></main>
  if (query.isError || !query.data) return <main className="mx-auto max-w-3xl px-5 py-20"><Notice tone="error">Không tìm thấy sách hoặc cửa hàng đang gặp sự cố.</Notice><Button asChild variant="outline" className="mt-6"><Link to="/books">Quay lại tủ sách</Link></Button></main>
  const book = query.data
  const isSaved = Boolean(wishlist.data?.some((item) => item.bookId === book.id))
  const addAndGoToCheckout = async () => { setCartMessage(''); setCartError(''); try { await addAsync(book, quantity); navigate('/checkout') } catch (error) { setCartError(getApiErrorMessage(error, 'Chưa thể thêm sách vào giỏ hàng.')) } }
  const addToCart = async () => { setCartMessage(''); setCartError(''); try { await addAsync(book, quantity); setCartMessage(`Đã thêm ${quantity} cuốn vào giỏ hàng.`) } catch (error) { setCartError(getApiErrorMessage(error, 'Chưa thể thêm sách vào giỏ hàng.')) } }
  return <main className="mx-auto max-w-5xl px-5 py-7 sm:px-8 sm:py-10">
    <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted"><Link to="/" className="hover:text-primary">Trang chủ</Link><span>/</span><Link to={`/books?category=${book.category.slug}`} className="hover:text-primary">{book.category.name}</Link><span>/</span><span className="max-w-[55vw] truncate text-foreground" aria-current="page">{book.title}</span></nav>

    <div className="grid items-start gap-6 md:grid-cols-12 md:gap-8">
      <div className="md:col-span-5">
        <div className="group relative rounded-2xl border border-[#d6c7b2] bg-[#faf6ee] p-6 shadow-[0_10px_28px_-14px_rgba(35,27,21,0.14)]">
          <div className="book-cover-3d mx-auto w-full max-w-[260px] sm:max-w-[290px]"><BookCover book={book} className="mx-auto w-full"/></div>
        </div>
        <div className="mt-4 grid gap-3 rounded-2xl border border-[#d6c7b2] bg-[#faf6ee]/80 px-4 py-3.5 text-xs text-[#3b2f26] sm:grid-cols-3 md:grid-cols-1 xl:grid-cols-3">
          <p className="flex items-center gap-2"><ShieldCheck size={16} className="shrink-0 text-[#9a4608]"/>Sách bản quyền chính hãng</p>
          <p className="flex items-center gap-2"><PackageCheck size={16} className="shrink-0 text-[#9a4608]"/>Đóng gói chống sốc cẩn thận</p>
          <p className="flex items-center gap-2"><RotateCcw size={16} className="shrink-0 text-[#9a4608]"/>Hỗ trợ đổi trả trong 7 ngày</p>
        </div>
      </div>

      <section className="min-w-0 py-1 md:col-span-7 sm:py-3" aria-label="Thông tin đặt mua">
        <Link to={`/books?category=${book.category.slug}`} className="inline-flex min-h-9 items-center rounded-full border border-[#d6c7b2] bg-[#e7dcc8] px-4 text-[10px] font-semibold uppercase tracking-[.14em] text-primary transition-colors hover:bg-card">{book.category.name}</Link>
        <h1 className="mt-4 text-4xl leading-tight tracking-[-.025em] sm:text-5xl">{book.title}</h1>
        <p className="mt-2 text-sm text-muted">Tác giả <span className="font-medium text-foreground">{book.author}</span></p>
        <div className="mt-3 flex flex-wrap items-center gap-3"><RatingSummary rating={book.averageRating ?? 0} count={book.reviewCount ?? 0}/><button type="button" onClick={() => setTab('reviews')} className="text-xs text-primary underline underline-offset-4">Xem đánh giá</button></div>
        <div className="mt-5 inline-flex max-w-full flex-wrap items-baseline gap-3 rounded-xl border border-[#d6c7b2] bg-card px-4 py-3 shadow-[0_8px_22px_-18px_rgba(68,39,19,.3)]"><span className="text-2xl font-bold text-[#9a4608] sm:text-3xl">{money(effectiveBookPrice(book))}</span>{effectiveBookPrice(book) < book.priceVnd && <><span className="text-sm text-muted line-through">{money(book.priceVnd)}</span><span className="rounded-full bg-[#e7dcc8] px-3 py-1 text-[10px] font-semibold text-primary">Ưu đãi</span></>}</div>
        <div className="mt-4 flex flex-wrap items-center gap-4"><p className={`rounded-full px-3 py-1.5 text-xs font-semibold ${book.stock > 0 ? 'bg-[#edf4ed] text-emerald-900' : 'bg-red-50 text-red-800'}`}><span className={`mr-2 inline-block size-2 rounded-full ${book.stock > 0 ? 'bg-emerald-700' : 'bg-red-700'}`}/>{book.stock > 0 ? `Còn ${book.stock} cuốn` : 'Tạm hết hàng'}</p>{book.stock > 0 && <div className="inline-flex min-h-11 items-center rounded-full border border-[#d6c7b2] bg-card p-1 shadow-sm"><button type="button" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label="Giảm số lượng" className="grid size-9 place-items-center rounded-full transition-colors hover:bg-[#e7dcc8] disabled:opacity-40"><Minus size={15}/></button><span className="min-w-10 text-center text-sm" aria-live="polite">{quantity}</span><button type="button" disabled={quantity >= Math.min(book.stock, 50)} onClick={() => setQuantity((value) => Math.min(Math.min(book.stock, 50), value + 1))} aria-label="Tăng số lượng" className="grid size-9 place-items-center rounded-full transition-colors hover:bg-[#e7dcc8] disabled:opacity-40"><Plus size={15}/></button></div>}</div>
        {cartMessage && <p className="mt-3 text-xs text-emerald-800" role="status">{cartMessage}</p>}{cartError && <p className="mt-3 text-xs text-red-700" role="alert">{cartError}</p>}
        <div className="mt-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Button disabled={!book.stock || isPending} onClick={() => void addAndGoToCheckout()} className="min-h-12 rounded-full">{isPending ? 'Đang cập nhật giỏ…' : 'Mua ngay'} <ArrowRight size={16}/></Button><Button variant="outline" disabled={!book.stock || isPending} onClick={() => void addToCart()} className="min-h-12 rounded-full"><ShoppingBag size={16}/>{isPending ? 'Đang thêm…' : 'Thêm vào giỏ'}</Button><button type="button" onClick={() => user ? toggleWishlist.mutate(book.id) : navigate('/login')} disabled={toggleWishlist.isPending} aria-label={isSaved ? 'Bỏ khỏi danh sách yêu thích' : 'Thêm vào danh sách yêu thích'} aria-pressed={isSaved} className={`grid min-h-12 min-w-12 place-items-center rounded-full border border-[#d6c7b2] bg-card transition-all hover:border-primary/50 hover:bg-[#e7dcc8] active:scale-[0.96] ${isSaved ? 'text-primary' : 'text-muted'}`}><Heart size={19} className={isSaved ? 'fill-current' : ''}/></button></div>
        <p className="mt-3 text-xs leading-5 text-muted">Thanh toán an toàn bằng COD hoặc VNPay. Phí giao hàng được hiển thị trước khi xác nhận đơn.</p>
      </section>
    </div>

    <section className="mt-10 rounded-2xl border border-[#d6c7b2] bg-[#faf6ee] p-6 shadow-[0_8px_24px_-14px_rgba(35,27,21,0.08)] sm:p-8" aria-label="Thông tin sách">
      <div role="tablist" aria-label="Thông tin chi tiết sách" className="flex flex-wrap gap-x-7 border-b border-[#d6c7b2]">{([['description', 'Giới thiệu nội dung'], ['publication', 'Thông tin xuất bản'], ['reviews', 'Đánh giá của độc giả']] as const).map(([key, label]) => <button key={key} type="button" role="tab" id={`book-tab-${key}`} aria-selected={tab === key} aria-controls={`book-panel-${key}`} onClick={() => setTab(key)} className={`min-h-12 border-b-2 px-1 text-sm transition-colors ${tab === key ? 'border-[#9a4608] font-semibold text-[#9a4608]' : 'border-transparent text-muted hover:text-foreground'} rounded-xl`}>{label}{key === 'reviews' && book.reviewCount > 0 && <span className="ml-2 text-xs text-muted">({book.reviewCount})</span>}</button>)}</div>
      <div id={`book-panel-${tab}`} role="tabpanel" aria-labelledby={`book-tab-${tab}`} className="min-h-48 py-7">
        {tab === 'description' && <div className="max-w-3xl">{book.description?.trim() ? <p className="whitespace-pre-line text-sm leading-relaxed text-[#3b2f26]">{book.description}</p> : <p className="text-sm text-muted">Nội dung giới thiệu cho cuốn sách này sẽ sớm được cập nhật.</p>}</div>}
        {tab === 'publication' && <dl className="grid gap-x-10 sm:grid-cols-2">{[['Tác giả', book.author], ['Thể loại', book.category.name], ['Nhà xuất bản', book.publisher || 'Đang cập nhật'], ['Năm xuất bản', book.publishedYear?.toString() || 'Đang cập nhật'], ['Ngôn ngữ', book.language || 'Tiếng Việt'], ['Định dạng bìa', book.format || 'Bìa mềm'], ['Mã ISBN', book.isbn || 'Đang cập nhật']].map(([label, value]) => <div key={label} className="grid grid-cols-[130px_1fr] gap-4 border-b border-[#d6c7b2] py-3 text-sm"><dt className="text-muted">{label}</dt><dd className="font-medium text-[#231b15]">{value}</dd></div>)}</dl>}
        {tab === 'reviews' && <ReviewSection bookId={book.id} averageRating={book.averageRating ?? 0} reviewCount={book.reviewCount ?? 0}/>}
      </div>
    </section>

    {book.related.length > 0 && <section className="mt-12 border-t border-border pt-10" aria-label="Sách liên quan"><SectionHeading eyebrow="Cùng một tủ sách" title="Sách liên quan" linkTo={`/books?category=${book.category.slug}`} linkText="Xem thể loại"/><div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">{book.related.slice(0, 4).map((related) => <BookCard key={related.id} book={related}/>)}</div></section>}
  </main>
}
