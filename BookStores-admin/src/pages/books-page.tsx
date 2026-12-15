import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BookOpen, Check, ChevronDown, CircleAlert, Download, Eye, LoaderCircle, Pencil, Search, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AdminPageHeader } from '../components/admin-page-header'
import { AdminPagination } from '../components/admin-pagination'
import { adminApi, apiErrorMessage, type AdminBook } from '../lib/api'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })

function getStockStatus(book: AdminBook, lowStockThreshold = book.lowStockThreshold) {
  if (book.status === 'HIDDEN') return { label: 'Tạm ẩn', tone: 'bg-stone-100 text-stone-700' }
  if (book.stock === 0) return { label: 'Hết hàng', tone: 'bg-red-50 text-red-700' }
  if (book.stock <= lowStockThreshold) return { label: 'Sắp hết', tone: 'bg-orange-50 text-orange-800' }
  return { label: 'Còn hàng', tone: 'bg-emerald-50 text-emerald-800' }
}

function csvValue(value: unknown) {
  const text = String(value ?? '')
  const safe = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

function exportCsv(books: AdminBook[], lowStockThreshold: number) {
  const rows = [['Tên sách', 'Tác giả', 'ISBN', 'Thể loại', 'Giá niêm yết', 'Giá khuyến mãi', 'Tồn kho', 'Ngưỡng thấp', 'Trạng thái'], ...books.map((book) => [book.title, book.author, book.isbn ?? '', book.category.name, book.priceVnd, book.salePrice ?? '', book.stock, lowStockThreshold, getStockStatus(book, lowStockThreshold).label])]
  const csv = `\uFEFF${rows.map((row) => row.map(csvValue).join(',')).join('\r\n')}`
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `hieu-sach-van-chuong-sach-${new Date().toISOString().slice(0, 10)}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

export function BooksPage() {
  const [params, setParams] = useSearchParams()
  const initialSearch = params.get('q') ?? ''
  const initialStock = params.get('stock') === 'low_stock' ? 'low_stock' : ''
  const [search, setSearch] = useState(initialSearch)
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim())
  const [page, setPage] = useState(1)
  const [categoryId, setCategoryId] = useState(params.get('categoryId') ?? '')
  const [stockStatus, setStockStatus] = useState(initialStock)
  const [sort, setSort] = useState('newest')
  const [selected, setSelected] = useState<string[]>([])
  const [selectedBook, setSelectedBook] = useState<AdminBook | null>(null)
  const [deleteBook, setDeleteBook] = useState<AdminBook | null>(null)
  const queryClient = useQueryClient()

  useEffect(() => { const timer = window.setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1) }, 250); return () => window.clearTimeout(timer) }, [search])
  useEffect(() => {
    const nextSearch = params.get('q') ?? ''
    const nextStock = params.get('stock') === 'low_stock' ? 'low_stock' : ''
    setSearch(nextSearch); setDebouncedSearch(nextSearch.trim()); setStockStatus(nextStock); setCategoryId(params.get('categoryId') ?? '')
  }, [params])
  useEffect(() => { setSelected([]) }, [debouncedSearch, categoryId, stockStatus, sort])

  const books = useQuery({ queryKey: ['admin-books', { q: debouncedSearch, categoryId, stockStatus, sort, page }], queryFn: () => adminApi.books({ q: debouncedSearch || undefined, categoryId: categoryId || undefined, stockStatus: stockStatus || undefined, sort, page, limit: 10 }) })
  const categories = useQuery({ queryKey: ['admin-categories'], queryFn: adminApi.categories })
  const settings = useQuery({ queryKey: ['admin-settings'], queryFn: adminApi.settings })
  const dashboard = useQuery({ queryKey: ['admin-dashboard', '7d'], queryFn: () => adminApi.dashboard('7d') })
  const remove = useMutation({ mutationFn: (id: string) => adminApi.deleteBook(id), onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['admin-books'] }), queryClient.invalidateQueries({ queryKey: ['admin-categories'] }), queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })]); setDeleteBook(null); setSelected([]) } })
  const rows = books.data?.items ?? []
  const allVisibleSelected = rows.length > 0 && rows.every((book) => selected.includes(book.id))
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const stats = dashboard.data?.stockSummary
  const rawLowStockThreshold = (settings.data?.notifications as { lowStockThreshold?: unknown } | undefined)?.lowStockThreshold
  const lowStockThreshold = typeof rawLowStockThreshold === 'number' && Number.isSafeInteger(rawLowStockThreshold) && rawLowStockThreshold >= 0 ? rawLowStockThreshold : dashboard.data?.lowStockThreshold ?? (settings.isLoading ? 10 : 0)

  const changeFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true }); setPage(1)
  }

  const handleExport = async () => {
    if (exporting) return
    setExporting(true); setExportError('')
    try {
      const filters = { q: debouncedSearch || undefined, categoryId: categoryId || undefined, stockStatus: stockStatus || undefined, sort, limit: 100 }
      const firstPage = await adminApi.books({ ...filters, page: 1 })
      const allBooks = [...firstPage.items]
      for (let currentPage = 2; currentPage <= firstPage.pagination.pages; currentPage += 1) {
        const result = await adminApi.books({ ...filters, page: currentPage })
        allBooks.push(...result.items)
      }
      const exportBooks = selected.length ? allBooks.filter((book) => selected.includes(book.id)) : allBooks
      exportCsv(exportBooks, lowStockThreshold)
    } catch (error) {
      setExportError(apiErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  return <div>
    <AdminPageHeader title="Quản lý Sách" description="Quản trị danh mục, giá bán và tình trạng tồn kho." searchPlaceholder="Tìm tên sách, tác giả, mã ISBN..." searchValue={search} onSearchChange={setSearch}/>
    <section className="mb-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Chỉ số kho sách"><Stat title="Tổng đầu sách" value={stats?.total} icon={BookOpen}/><Stat title="Đang kinh doanh" value={stats?.active} icon={Check} tone="text-emerald-700"/><Stat title="Sắp hết hàng" value={stats?.lowStock} icon={AlertTriangle} tone="text-orange-800"/><Stat title="Hết hàng" value={stats?.outOfStock} icon={CircleAlert} tone="text-red-700"/></section>

    <section className="overflow-hidden rounded-xl border border-border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 md:px-5"><div className="flex flex-wrap items-center gap-2">
        <FilterSelect label="Thể loại" value={categoryId} onChange={(value) => { setCategoryId(value); changeFilter('categoryId', value) }}><option value="">Tất cả thể loại</option>{categories.data?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</FilterSelect>
        <FilterSelect label="Trạng thái kho" value={stockStatus} onChange={(value) => { setStockStatus(value); changeFilter('stock', value) }}><option value="">Tất cả trạng thái</option><option value="in_stock">Còn hàng</option><option value="low_stock">Sắp hết hàng</option><option value="out_of_stock">Hết hàng</option></FilterSelect>
        <FilterSelect label="Sắp xếp" value={sort} onChange={(value) => { setSort(value); setPage(1) }}><option value="newest">Mới cập nhật</option><option value="oldest">Cũ nhất</option><option value="title_asc">Tên A–Z</option><option value="title_desc">Tên Z–A</option><option value="price_asc">Giá tăng dần</option><option value="price_desc">Giá giảm dần</option><option value="stock_asc">Tồn kho thấp</option><option value="stock_desc">Tồn kho cao</option></FilterSelect>
      </div><button disabled={exporting || (!rows.length && !selected.length)} onClick={() => void handleExport()} className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold text-ink transition hover:border-amber hover:text-amber disabled:cursor-not-allowed disabled:opacity-50"><Download size={15}/>{exporting ? 'Đang xuất...' : selected.length ? `Xuất CSV (${selected.length})` : 'Xuất Excel / CSV'}</button></div>{exportError && <p role="alert" className="border-b border-border px-5 py-2 text-xs text-red-700">{exportError}</p>}

      <div className="flex items-center justify-between px-5 py-3 text-[11px] text-muted"><span>{books.data?.pagination.total ?? 0} đầu sách phù hợp</span>{selected.length > 0 && <button onClick={() => setSelected([])} className="font-medium text-amber">Bỏ chọn {selected.length} sách</button>}</div>
    <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-xs"><thead className="bg-[#fcf9f7] text-[10px] uppercase tracking-[.1em] text-muted"><tr><th className="w-10 px-5 py-3"><input type="checkbox" aria-label="Chọn tất cả sách đang hiển thị" checked={allVisibleSelected} onChange={(event) => setSelected(event.target.checked ? Array.from(new Set([...selected, ...rows.map((book) => book.id)])) : selected.filter((id) => !rows.some((book) => book.id === id)))} className="size-4 accent-[#b45309]"/></th><th className="px-3 py-3 font-semibold">Sách</th><th className="px-3 py-3 font-semibold">Mã ISBN</th><th className="px-3 py-3 font-semibold">Thể loại</th><th className="px-3 py-3 text-right font-semibold">Giá bán</th><th className="px-3 py-3 text-center font-semibold">Tồn kho</th><th className="px-3 py-3 font-semibold">Trạng thái</th><th className="px-5 py-3 text-right font-semibold">Thao tác</th></tr></thead><tbody className="divide-y divide-border">
        {books.isLoading && <tr><td colSpan={8} className="px-5 py-14 text-center text-sm text-muted"><LoaderCircle className="mx-auto mb-2 animate-spin text-amber" size={22}/>Đang tải danh sách sách…</td></tr>}
        {books.isError && <tr><td colSpan={8} className="px-5 py-12 text-center text-sm text-red-700">{apiErrorMessage(books.error)} <button onClick={() => void books.refetch()} className="ml-2 font-semibold underline">Thử lại</button></td></tr>}
        {!books.isLoading && !books.isError && rows.map((book) => { const stock = getStockStatus(book, lowStockThreshold); return <tr key={book.id} className="transition hover:bg-paper/50"><td className="px-5 py-3"><input type="checkbox" aria-label={`Chọn ${book.title}`} checked={selected.includes(book.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, book.id] : current.filter((id) => id !== book.id))} className="size-4 accent-[#b45309]"/></td><td className="max-w-[310px] px-3 py-3"><div className="flex items-center gap-3"><div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#faf2ee]">{book.coverUrl ? <img src={book.coverUrl} alt={`Bìa ${book.title}`} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }}/> : <BookOpen size={16} className="text-amber"/>}</div><div className="min-w-0"><p className="truncate font-semibold text-ink">{book.title}</p><p className="mt-1 truncate text-[10px] text-muted">{book.author}</p></div></div></td><td className="whitespace-nowrap px-3 py-3 text-muted">{book.isbn || '—'}</td><td className="px-3 py-3"><span className="rounded-full bg-[#f6efeb] px-2.5 py-1 text-[10px] font-medium">{book.category.name}</span></td><td className="whitespace-nowrap px-3 py-3 text-right"><p className="font-semibold">{currency.format(book.salePrice ?? book.priceVnd)}</p>{book.salePrice != null && <p className="mt-0.5 text-[10px] text-muted line-through">{currency.format(book.priceVnd)}</p>}</td><td className="px-3 py-3 text-center"><span className="inline-flex items-center justify-center gap-1.5 font-semibold">{book.stock <= lowStockThreshold && book.status !== 'HIDDEN' && <AlertTriangle size={13} className={book.stock === 0 ? 'text-red-600' : 'text-orange-600'}/>}{book.stock}</span><p className="mt-0.5 text-[9px] text-muted">ngưỡng {lowStockThreshold}</p></td><td className="px-3 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${stock.tone}`}>{stock.label}</span></td><td className="px-5 py-3"><div className="flex justify-end gap-1"><button onClick={() => setSelectedBook(book)} title="Xem nhanh" aria-label={`Xem ${book.title}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-[#faf2ee] hover:text-amber"><Eye size={15}/></button><Link to={`/books/${book.id}/edit`} title="Sửa sách" aria-label={`Sửa ${book.title}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-[#faf2ee] hover:text-amber"><Pencil size={15}/></Link><button onClick={() => { setDeleteBook(book); remove.reset() }} title="Ẩn sách" aria-label={`Ẩn ${book.title}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-red-50 hover:text-red-700"><Trash2 size={15}/></button></div></td></tr> })}
        {!books.isLoading && !books.isError && rows.length === 0 && <tr><td colSpan={8} className="px-5 py-14 text-center"><div className="mx-auto grid size-11 place-items-center rounded-full bg-[#faf2ee] text-amber"><Search size={18}/></div><p className="mt-3 text-sm font-medium">Chưa tìm thấy đầu sách phù hợp</p><p className="mt-1 text-xs text-muted">Thử đổi từ khóa hoặc bộ lọc.</p></td></tr>}
      </tbody></table></div>
      <AdminPagination page={books.data?.pagination.page ?? page} totalPages={books.data?.pagination.pages ?? 1} onPageChange={setPage} disabled={books.isLoading} extraText={`${(books.data?.pagination.total ?? 0).toLocaleString('vi-VN')} kết quả`}/>
    </section>
    {selectedBook && <BookPreview book={selectedBook} lowStockThreshold={lowStockThreshold} onClose={() => setSelectedBook(null)}/>}
    {deleteBook && <ConfirmHide book={deleteBook} busy={remove.isPending} error={remove.isError ? apiErrorMessage(remove.error) : ''} onClose={() => setDeleteBook(null)} onConfirm={() => remove.mutate(deleteBook.id)}/>}
  </div>
}

function Stat({ title, value, icon: Icon, tone = 'text-ink' }: { title: string; value?: number; icon: typeof BookOpen; tone?: string }) {
  return <article className="rounded-xl border border-border bg-white p-4"><div className="flex items-center justify-between gap-3"><p className="text-[11px] font-medium text-muted">{title}</p><Icon size={16} className={tone}/></div><p className="mt-3 font-display text-[24px] font-semibold">{value?.toLocaleString('vi-VN') ?? '—'}</p></article>
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return <label className="relative flex h-9 items-center"><span className="sr-only">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} className="h-full appearance-none rounded-xl border border-border bg-white py-0 pl-3 pr-8 text-[10px] font-medium outline-none focus:border-amber">{children}</select><ChevronDown size={13} className="pointer-events-none absolute right-2.5 text-muted"/></label>
}

function BookPreview({ book, lowStockThreshold, onClose }: { book: AdminBook; lowStockThreshold: number; onClose: () => void }) {
  return <Modal onClose={onClose} title="Thông tin sách"><div className="flex gap-4"><div className="grid h-40 w-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#faf2ee]">{book.coverUrl ? <img src={book.coverUrl} alt={`Bìa ${book.title}`} className="h-full w-full object-cover"/> : <BookOpen size={28} className="text-amber"/>}</div><div className="min-w-0"><h2 className="font-display text-xl font-semibold">{book.title}</h2><p className="mt-1 text-xs text-muted">{book.author}{book.translator ? ` · Dịch giả ${book.translator}` : ''}</p><p className="mt-3 text-sm font-semibold text-amber">{currency.format(book.salePrice ?? book.priceVnd)}{book.salePrice != null && <span className="ml-2 text-xs font-normal text-muted line-through">{currency.format(book.priceVnd)}</span>}</p><p className="mt-2 text-xs text-muted">{book.category.name} · {book.format} · {book.language}</p><p className="mt-2 text-xs text-muted">ISBN: {book.isbn || '—'} · {book.pageCount ? `${book.pageCount} trang` : 'Chưa rõ số trang'}</p><p className="mt-2 text-xs text-muted">Tồn kho: {book.stock} cuốn · {getStockStatus(book, lowStockThreshold).label}</p></div></div><p className="mt-5 max-h-36 overflow-auto whitespace-pre-wrap text-xs leading-6 text-muted">{book.description}</p><div className="mt-5 flex justify-end gap-2"><a href={`http://localhost:5173/books/${book.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl border border-border px-3 text-xs font-semibold hover:border-amber hover:text-amber">Mở ở cửa hàng</a><Link to={`/books/${book.id}/edit`} onClick={onClose} className="inline-flex h-9 items-center rounded-xl bg-amber px-3 text-xs font-semibold text-white hover:bg-amber-hover">Sửa sách</Link></div></Modal>
}

function ConfirmHide({ book, busy, error, onClose, onConfirm }: { book: AdminBook; busy: boolean; error: string; onClose: () => void; onConfirm: () => void }) {
  return <Modal onClose={onClose} title="Xác nhận ẩn sách"><p className="text-sm leading-6 text-muted">Bạn muốn ẩn <strong className="text-ink">{book.title}</strong> khỏi cửa hàng? Lịch sử đơn hàng được giữ nguyên.</p>{error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}<div className="mt-6 flex justify-end gap-2"><button onClick={onClose} className="h-10 rounded-xl border border-border px-4 text-xs font-medium">Hủy</button><button disabled={busy} onClick={onConfirm} className="h-10 rounded-xl bg-red-700 px-4 text-xs font-semibold text-white disabled:opacity-60">{busy ? 'Đang ẩn…' : 'Xác nhận ẩn sách'}</button></div></Modal>
}

function Modal({ children, title, onClose }: { children: ReactNode; title: string; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-xl rounded-xl border border-border bg-white p-6"><div className="mb-5 flex items-center justify-between border-b border-border pb-3"><h2 className="font-display text-xl font-semibold">{title}</h2><button onClick={onClose} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-paper" aria-label="Đóng"><X size={17}/></button></div>{children}</section></div>
}
