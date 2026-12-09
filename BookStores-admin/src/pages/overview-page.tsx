import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownToLine, ArrowUpRight, BookOpen, ClipboardList, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AdminPageHeader } from '../components/admin-page-header'
import { adminApi, apiErrorMessage, type Dashboard } from '../lib/api'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const statusLabel: Record<string, string> = { PENDING_PAYMENT: 'Chờ thanh toán', PLACED: 'Chờ xử lý', PROCESSING: 'Đang chuẩn bị', SHIPPED: 'Đang giao', DELIVERED: 'Hoàn thành', CANCELLED: 'Đã hủy' }
const statusTone: Record<string, string> = { PENDING_PAYMENT: 'bg-orange-50 text-orange-800', PLACED: 'bg-amber-50 text-amber-800', PROCESSING: 'bg-blue-50 text-blue-800', SHIPPED: 'bg-violet-50 text-violet-800', DELIVERED: 'bg-emerald-50 text-emerald-800', CANCELLED: 'bg-stone-100 text-stone-600' }

function growth(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 'Mới phát sinh trong kỳ' : 'Chưa có biến động'
  const delta = ((current - previous) / previous) * 100
  return `${delta > 0 ? '+' : ''}${Math.round(delta)}% so với kỳ trước`
}

function QuickSearch({ value }: { value: string }) {
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [value])
  const results = useQuery({
    queryKey: ['admin-quick-search', debounced],
    enabled: debounced.length >= 2,
    queryFn: async () => {
      const [books, orders, customers] = await Promise.allSettled([
        adminApi.books({ q: debounced, limit: 4 }), adminApi.orders({ q: debounced, limit: 4 }), adminApi.customers({ q: debounced, limit: 4 }),
      ])
      return { books: books.status === 'fulfilled' ? books.value.items : [], orders: orders.status === 'fulfilled' ? orders.value.items : [], customers: customers.status === 'fulfilled' ? customers.value.items : [] }
    },
  })
  const data = results.data
  const hasResults = Boolean(data && (data.books.length || data.orders.length || data.customers.length))
  return <div className="max-h-[420px] w-[min(420px,calc(100vw-32px))] overflow-auto rounded-[8px] border border-border bg-white p-2">
    {value.trim().length >= 2 && <>
      {results.isFetching && <p className="px-3 py-2 text-xs text-muted">Đang tìm trong sách, đơn hàng và độc giả…</p>}
      {data?.orders.map((order) => <Link key={order.id} to={`/orders/${order.id}`} className="block rounded-[6px] px-3 py-2.5 hover:bg-paper"><p className="text-xs font-semibold">Đơn {order.orderNumber}</p><p className="mt-1 text-[10px] text-muted">{order.user.fullName} · {currency.format(order.totalVnd)}</p></Link>)}
      {data?.books.map((book) => <Link key={book.id} to={`/books/${book.id}/edit`} className="block rounded-[6px] px-3 py-2.5 hover:bg-paper"><p className="text-xs font-semibold">{book.title}</p><p className="mt-1 text-[10px] text-muted">{book.author} · ISBN {book.isbn || 'chưa có'}</p></Link>)}
      {data?.customers.map((customer) => <Link key={customer.id} to={`/customers?q=${encodeURIComponent(value.trim())}`} className="block rounded-[6px] px-3 py-2.5 hover:bg-paper"><p className="text-xs font-semibold">{customer.fullName}</p><p className="mt-1 text-[10px] text-muted">{customer.email}</p></Link>)}
      {data && !hasResults && !results.isFetching && <p className="px-3 py-3 text-xs text-muted">Không tìm thấy kết quả phù hợp.</p>}
    </>}
  </div>
}

function StockModal({ book, onClose }: { book: Dashboard['lowStockBooks'][number]; onClose: () => void }) {
  const [quantity, setQuantity] = useState('')
  const [error, setError] = useState('')
  const queryClient = useQueryClient()
  const mutation = useMutation({ mutationFn: (stock: number) => adminApi.setStock(book.id, stock), onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }); await queryClient.invalidateQueries({ queryKey: ['admin-books'] }); onClose() } })
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const incoming = Number(quantity)
    if (!Number.isInteger(incoming) || incoming <= 0) { setError('Nhập số lượng là số nguyên lớn hơn 0.'); return }
    mutation.mutate(book.stock + incoming)
  }
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-labelledby="stock-dialog-title" className="w-full max-w-md rounded-[8px] border border-border bg-white p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-amber">Nhập kho nhanh</p><h2 id="stock-dialog-title" className="mt-1 font-display text-2xl font-semibold">{book.title}</h2><p className="mt-1 text-xs text-muted">Tồn hiện tại: {book.stock} cuốn</p></div><button onClick={onClose} className="grid size-9 place-items-center rounded-[8px] text-muted hover:bg-paper" aria-label="Đóng"><X size={17}/></button></div><form onSubmit={submit} className="mt-6"><label htmlFor="restock-quantity" className="mb-2 block text-xs font-medium">Số lượng nhập thêm</label><input id="restock-quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => { setQuantity(event.target.value); setError('') }} className="h-11 w-full rounded-[8px] border border-border px-3 text-sm outline-none focus:border-amber" autoFocus/>{error && <p className="mt-2 text-xs text-red-700">{error}</p>}{mutation.isError && <p className="mt-2 text-xs text-red-700">{apiErrorMessage(mutation.error)}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="h-10 rounded-[8px] border border-border px-4 text-xs font-medium">Hủy</button><button disabled={mutation.isPending} className="h-10 rounded-[8px] bg-amber px-4 text-xs font-semibold text-white hover:bg-amber-hover disabled:opacity-60">{mutation.isPending ? 'Đang cập nhật…' : `Cập nhật tồn kho · ${book.stock + (Number(quantity) || 0)}`}</button></div></form></section></div>
}

function Chart({ data, period }: { data: Dashboard['series']; period: Dashboard['period'] }) {
  const maxRevenue = Math.max(1, ...data.map((point) => point.revenueVnd))
  const maxOrders = Math.max(1, ...data.map((point) => point.orderCount))
  const label = (key: string) => {
    if (period === 'year') { const month = Number(key.slice(5, 7)) - 1; return new Date(Number(key.slice(0, 4)), month, 1).toLocaleDateString('vi-VN', { month: 'short' }) }
    const date = new Date(`${key}T12:00:00`)
    if (period === '7d') return date.toLocaleDateString('vi-VN', { weekday: 'short' }).replace('Th ', 'T').replace('CN', 'CN')
    if (date.getDate() !== 1 && date.getDate() % 5 !== 0) return ''
    return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
  }
  const tooltip = (point: Dashboard['series'][number]) => {
    const date = new Date(`${point.date}T12:00:00`)
    return `${date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Doanh thu ${currency.format(point.revenueVnd)} · ${point.orderCount} đơn`
  }
  return <div className="mt-7 w-full min-w-0 border-b border-border pb-2"><div className="flex h-56 w-full min-w-0 items-end gap-1">{data.map((point) => <div key={point.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" title={tooltip(point)} aria-label={tooltip(point)}><div className="flex h-[88%] w-full min-w-0 max-w-14 items-end justify-center gap-0.5"><div className="min-w-0 flex-1 rounded-t-sm bg-amber transition-all" style={{ height: point.revenueVnd > 0 ? `${Math.max(6, (point.revenueVnd / maxRevenue) * 100)}%` : '0%' }}/><div className="min-w-0 flex-1 rounded-t-sm bg-[#c9c2bd] transition-all" style={{ height: point.orderCount > 0 ? `${Math.max(6, (point.orderCount / maxOrders) * 100)}%` : '0%' }}/></div><span className="h-3 whitespace-nowrap text-[9px] text-muted sm:text-[10px]">{label(point.date)}</span></div>)}</div></div>
}

export function OverviewPage() {
  const [period, setPeriod] = useState<Dashboard['period']>('7d')
  const [quickSearch, setQuickSearch] = useState('')
  const [orderTab, setOrderTab] = useState('all')
  const [restockBook, setRestockBook] = useState<Dashboard['lowStockBooks'][number] | null>(null)
  const navigate = useNavigate()
  const query = useQuery({ queryKey: ['admin-dashboard', period], queryFn: () => adminApi.dashboard(period), refetchInterval: 60_000 })
  const dashboard = query.data

  if (query.isLoading) return <div role="status" className="rounded-[8px] border border-border bg-white p-8 text-sm text-muted">Đang tải dữ liệu tổng quan…</div>
  if (query.isError || !dashboard) return <section role="alert" className="rounded-[8px] border border-red-200 bg-white p-6"><p className="font-medium text-red-800">Chưa tải được dữ liệu tổng quan</p><p className="mt-1 text-sm text-muted">{apiErrorMessage(query.error)}</p><button onClick={() => void query.refetch()} className="mt-4 rounded-[8px] bg-amber px-4 py-2 text-sm font-semibold text-white hover:bg-amber-hover">Thử lại</button></section>

  const orders = dashboard.recentOrders.filter((order) => orderTab === 'all' || (orderTab === 'pending' && ['PLACED', 'PENDING_PAYMENT', 'PROCESSING'].includes(order.status)) || (orderTab === 'shipping' && order.status === 'SHIPPED') || (orderTab === 'done' && order.status === 'DELIVERED'))
  const revenueGrowthText = growth(dashboard.monthlyRevenueVnd, dashboard.previousMonthRevenueVnd)
  const customerGrowthText = growth(dashboard.newCustomersCount, dashboard.previousNewCustomersCount)

  return <div>
    <AdminPageHeader title="Tổng quan hệ thống" description="Theo dõi nhịp vận hành và chăm sóc từng đầu sách của hiệu sách." searchPlaceholder="Tìm mã đơn, tên sách, khách hàng..." searchValue={quickSearch} onSearchChange={setQuickSearch} searchResults={quickSearch.trim().length >= 2 ? <div className="absolute right-0 top-12 z-30"> <QuickSearch value={quickSearch}/></div> : null} onSearchSubmit={() => { const query = quickSearch.trim(); navigate(/^BS[-\s]/i.test(query) ? `/orders?q=${encodeURIComponent(query)}` : query.includes('@') ? `/customers?q=${encodeURIComponent(query)}` : `/books?q=${encodeURIComponent(query)}`) }}/>

    <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Chỉ số cửa hàng">
      <Kpi title="Doanh thu tháng này" value={currency.format(dashboard.monthlyRevenueVnd)} note={revenueGrowthText} icon={ArrowDownToLine} positive={dashboard.monthlyRevenueVnd >= dashboard.previousMonthRevenueVnd}/>
      <Kpi title="Đơn hàng mới" value={dashboard.newOrdersCount.toLocaleString('vi-VN')} note={`${dashboard.pendingOrderCount} đơn đang chờ xác nhận`} icon={ClipboardList} positive={dashboard.newOrdersCount >= dashboard.previousNewOrdersCount}/>
      <Kpi title="Tổng số đầu sách" value={dashboard.bookCount.toLocaleString('vi-VN')} note={`${dashboard.categoryCount} thể loại đang hoạt động`} icon={BookOpen}/>
      <Kpi title="Độc giả đăng ký" value={dashboard.customerCount.toLocaleString('vi-VN')} note={`${dashboard.newCustomersCount} độc giả mới trong tuần · ${customerGrowthText}`} icon={Users} positive={dashboard.newCustomersCount >= dashboard.previousNewCustomersCount}/>
    </section>

    <section className="mt-5 grid gap-5 2xl:grid-cols-[2fr_1fr]">
      <article className="min-w-0 rounded-[8px] border border-border bg-white p-5 md:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Doanh thu & đơn hàng</h2><p className="mt-1 text-xs text-muted">So sánh doanh thu đã thanh toán và số đơn theo kỳ.</p></div><div className="flex rounded-[8px] border border-border bg-[#fcf9f7] p-1" aria-label="Kỳ thống kê">{([['7d', '7 ngày'], ['30d', '30 ngày'], ['year', 'Năm nay']] as const).map(([value, label]) => <button key={value} onClick={() => setPeriod(value)} className={`min-h-8 rounded-[6px] px-2.5 text-[10px] font-medium transition sm:px-3 ${period === value ? 'bg-white text-amber' : 'text-muted hover:text-ink'}`}>{label}</button>)}</div></div><Chart data={dashboard.series} period={period}/><div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-muted"><span className="inline-flex items-center gap-2"><i className="size-2.5 rounded-[2px] bg-amber"/>Doanh thu (VND)</span><span className="inline-flex items-center gap-2"><i className="size-2.5 rounded-[2px] bg-[#c9c2bd]"/>Số đơn</span><span className="ml-auto">{period === 'year' ? 'Theo tháng' : 'Theo ngày'}</span></div></article>

      <article className="rounded-[8px] border border-border bg-white p-5 md:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Sách sắp hết hàng</h2><p className="mt-1 text-xs text-muted">Tồn kho chạm ngưỡng cảnh báo.</p></div><Link to="/books?stock=low_stock" className="shrink-0 text-[11px] font-semibold text-amber hover:text-amber-hover">Xem tất cả</Link></div><div className="mt-4 divide-y divide-border">{dashboard.lowStockBooks.length ? dashboard.lowStockBooks.slice(0, 4).map((book) => <StockRow key={book.id} book={book} onRestock={() => setRestockBook(book)}/>) : <p className="py-7 text-center text-xs text-muted">Không có sách sắp hết.</p>}</div></article>
    </section>

    <section className="mt-5 overflow-hidden rounded-[8px] border border-border bg-white"><div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4 md:px-6"><div><h2 className="font-display text-xl font-semibold">Đơn hàng gần đây</h2><p className="mt-1 text-xs text-muted">Mười đơn phát sinh gần nhất trên hệ thống.</p></div><div className="flex gap-1 overflow-x-auto rounded-[8px] bg-[#faf7f5] p-1">{[['all', 'Tất cả'], ['pending', 'Chờ xử lý'], ['shipping', 'Đang giao'], ['done', 'Hoàn thành']].map(([value, label]) => <button key={value} onClick={() => setOrderTab(value)} className={`min-h-8 shrink-0 rounded-[6px] px-3 text-[10px] font-medium ${orderTab === value ? 'bg-white text-amber' : 'text-muted hover:text-ink'}`}>{label}</button>)}</div></div><div className="overflow-x-auto"><table className="w-full min-w-[870px] text-left text-xs"><thead className="bg-[#fcf9f7] text-[10px] uppercase tracking-[.1em] text-muted"><tr><th className="px-5 py-3 font-semibold md:px-6">Mã đơn</th><th className="px-4 py-3 font-semibold">Khách hàng</th><th className="px-4 py-3 font-semibold">Sản phẩm</th><th className="px-4 py-3 text-right font-semibold">Tổng tiền</th><th className="px-4 py-3 font-semibold">Trạng thái</th><th className="px-5 py-3 text-right font-semibold md:px-6">Thao tác</th></tr></thead><tbody className="divide-y divide-border">{orders.map((order) => <tr key={order.id} className="transition hover:bg-paper/60"><td className="px-5 py-3.5 font-semibold md:px-6">{order.orderNumber}</td><td className="px-4 py-3.5">{order.user.fullName}</td><td className="max-w-[250px] px-4 py-3.5"><p className="truncate">{order.items.map((item) => `${item.titleSnapshot} ×${item.quantity}`).join(', ') || '—'}</p></td><td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold">{currency.format(order.totalVnd)}</td><td className="px-4 py-3.5"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium ${statusTone[order.status] ?? 'bg-stone-100 text-stone-600'}`}>{statusLabel[order.status] ?? order.status}</span></td><td className="px-5 py-3.5 text-right md:px-6"><Link to={`/orders/${order.id}`} className="font-medium text-amber hover:underline">Xem</Link><span className="px-2 text-border">·</span><Link to={`/orders/${order.id}`} className="font-medium text-muted hover:text-amber">Sửa</Link></td></tr>)}</tbody></table>{orders.length === 0 && <p className="px-6 py-8 text-center text-sm text-muted">Không có đơn hàng trong trạng thái này.</p>}</div></section>
    {restockBook && <StockModal book={restockBook} onClose={() => setRestockBook(null)}/>}
  </div>
}

function Kpi({ title, value, note, icon: Icon, positive }: { title: string; value: string; note: string; icon: typeof Users; positive?: boolean }) {
  return <article className="rounded-[8px] border border-border bg-white p-5"><div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-muted">{title}</p><span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-[#faf2ee] text-amber"><Icon size={17}/></span></div><p className="mt-4 truncate font-display text-[24px] font-semibold tracking-tight" title={value}>{value}</p><p className={`mt-2 flex min-h-4 items-center gap-1 text-[10px] ${positive === undefined ? 'text-muted' : positive ? 'text-emerald-700' : 'text-red-700'}`}><ArrowUpRight size={12}/>{note}</p></article>
}

function StockRow({ book, onRestock }: { book: Dashboard['lowStockBooks'][number]; onRestock: () => void }) {
  return <div className="flex items-center gap-3 py-3 first:pt-0"><div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-[#faf2ee]">{book.coverUrl ? <img src={book.coverUrl} alt={`Bìa ${book.title}`} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }}/> : <BookOpen size={17} className="text-amber"/>}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{book.title}</p><p className="mt-0.5 truncate text-[10px] text-muted">{book.author}</p><span className="mt-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[9px] font-semibold text-red-700">Còn {book.stock} cuốn</span></div><button onClick={onRestock} className="shrink-0 rounded-[6px] border border-border px-2.5 py-2 text-[10px] font-semibold hover:border-amber hover:text-amber">Nhập kho</button></div>
}
