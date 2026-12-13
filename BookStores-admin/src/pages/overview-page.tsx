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
  return <div className="max-h-[420px] w-[min(420px,calc(100vw-32px))] overflow-auto rounded-xl border border-border bg-white p-2">
    {value.trim().length >= 2 && <>
      {results.isFetching && <p className="px-3 py-2 text-xs text-muted">Đang tìm trong sách, đơn hàng và độc giả…</p>}
      {data?.orders.map((order) => <Link key={order.id} to={`/orders/${order.id}`} className="block rounded-lg px-3 py-2.5 hover:bg-paper"><p className="text-xs font-semibold">Đơn {order.orderNumber}</p><p className="mt-1 text-[10px] text-muted">{order.user.fullName} · {currency.format(order.totalVnd)}</p></Link>)}
      {data?.books.map((book) => <Link key={book.id} to={`/books/${book.id}/edit`} className="block rounded-lg px-3 py-2.5 hover:bg-paper"><p className="text-xs font-semibold">{book.title}</p><p className="mt-1 text-[10px] text-muted">{book.author} · ISBN {book.isbn || 'chưa có'}</p></Link>)}
      {data?.customers.map((customer) => <Link key={customer.id} to={`/customers?q=${encodeURIComponent(value.trim())}`} className="block rounded-lg px-3 py-2.5 hover:bg-paper"><p className="text-xs font-semibold">{customer.fullName}</p><p className="mt-1 text-[10px] text-muted">{customer.email}</p></Link>)}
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
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-labelledby="stock-dialog-title" className="w-full max-w-md rounded-xl border border-border bg-white p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-amber">Nhập kho nhanh</p><h2 id="stock-dialog-title" className="mt-1 font-display text-2xl font-semibold">{book.title}</h2><p className="mt-1 text-xs text-muted">Tồn hiện tại: {book.stock} cuốn</p></div><button onClick={onClose} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-paper" aria-label="Đóng"><X size={17}/></button></div><form onSubmit={submit} className="mt-6"><label htmlFor="restock-quantity" className="mb-2 block text-xs font-medium">Số lượng nhập thêm</label><input id="restock-quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => { setQuantity(event.target.value); setError('') }} className="h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-amber" autoFocus/>{error && <p className="mt-2 text-xs text-red-700">{error}</p>}{mutation.isError && <p className="mt-2 text-xs text-red-700">{apiErrorMessage(mutation.error)}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="h-10 rounded-xl border border-border px-4 text-xs font-medium">Hủy</button><button disabled={mutation.isPending} className="h-10 rounded-xl bg-amber px-4 text-xs font-semibold text-white hover:bg-amber-hover disabled:opacity-60">{mutation.isPending ? 'Đang cập nhật…' : `Cập nhật tồn kho · ${book.stock + (Number(quantity) || 0)}`}</button></div></form></section></div>
}

function Chart({ data }: { data: Dashboard['series'] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const totalRevenue = data.reduce((total, point) => total + point.revenueVnd, 0)
  const totalOrders = data.reduce((total, point) => total + point.orderCount, 0)
  const averageOrderValue = totalOrders > 0 ? currency.format(totalRevenue / totalOrders) : '0 đ'
  const maxRevenue = Math.max(0, ...data.map((point) => point.revenueVnd))
  const maxOrders = Math.max(0, ...data.map((point) => point.orderCount))
  const niceRevenueTick = (value: number) => {
    if (value <= 0) return 0
    const roughTick = value / 3
    const magnitude = 10 ** Math.floor(Math.log10(roughTick))
    const normalized = roughTick / magnitude
    const multiplier = [1, 2, 2.5, 3, 4, 5, 10].find((candidate) => candidate >= normalized) ?? 10
    return multiplier * magnitude
  }
  const revenueTick = niceRevenueTick(maxRevenue)
  const revenueCeiling = revenueTick * 3
  const revenueScale = Math.max(1, revenueCeiling)
  const ordersScale = Math.max(1, maxOrders)
  const ticks = [3, 2, 1, 0].map((step) => ({
    position: ((3 - step) / 3) * 100,
    value: revenueTick * step,
  }))
  const formatAxisValue = (value: number) => {
    if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1)).toLocaleString('vi-VN')} tr`
    if (value >= 1_000) return `${Number((value / 1_000).toFixed(1)).toLocaleString('vi-VN')}k`
    return `${value.toLocaleString('vi-VN')} đ`
  }
  const points = data.map((point, index) => ({
    xPercent: ((index + 0.5) / Math.max(1, data.length)) * 100,
    x: ((index + 0.5) / Math.max(1, data.length)) * 1000,
    y: 100 - (point.orderCount / ordersScale) * 100,
  }))
  const linePath = points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`
    const previous = points[index - 1]
    const controlX = (previous.x + point.x) / 2
    return `${path} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`
  }, '')
  const pointTooltip = (point: Dashboard['series'][number]) => `${point.label} (${point.rangeLabel}) · Doanh thu ${currency.format(point.revenueVnd)} · ${point.orderCount} đơn`

  return <div className="mt-5 min-w-0">
    <div className="grid gap-2 sm:grid-cols-3" aria-label="Tóm tắt kỳ thống kê">
      <div className="rounded-xl border border-[#e5dacb] bg-[#f5efe6] px-4 py-2.5"><p className="text-[10px] text-muted">Tổng doanh thu kỳ</p><p className="mt-1 truncate text-sm font-semibold tabular-nums">{currency.format(totalRevenue)}</p></div>
      <div className="rounded-xl border border-[#e5dacb] bg-[#f5efe6] px-4 py-2.5"><p className="text-[10px] text-muted">Tổng số đơn</p><p className="mt-1 text-sm font-semibold tabular-nums">{totalOrders.toLocaleString('vi-VN')} đơn</p></div>
      <div className="rounded-xl border border-[#e5dacb] bg-[#f5efe6] px-4 py-2.5"><p className="text-[10px] text-muted">Trung bình / đơn</p><p className="mt-1 truncate text-sm font-semibold tabular-nums">{averageOrderValue}</p></div>
    </div>

    <div className="mt-6 grid min-w-0 grid-cols-[42px_minmax(0,1fr)_28px] gap-1 sm:grid-cols-[54px_minmax(0,1fr)_34px] sm:gap-2" role="group" aria-label="Biểu đồ doanh thu và số đơn theo kỳ">
      <div className="relative h-[260px]" aria-hidden="true">
        {ticks.map((tick) => <span key={tick.position} className="absolute right-0 -translate-y-1/2 whitespace-nowrap pr-1 text-[8px] tabular-nums text-muted sm:text-[10px]" style={{ top: `${56 + (168 * tick.position) / 100}px` }}>{formatAxisValue(tick.value)}</span>)}
      </div>
      <div className="relative h-[260px] min-w-0">
        <div className="absolute inset-x-0 top-14 bottom-9">
          {ticks.map((tick) => <div key={tick.position} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#e5dacb]" style={{ top: `${tick.position}%` }} />)}
          <div className="absolute inset-0 flex min-w-0 items-stretch">
            {data.map((point, index) => {
              const revenueHeight = (point.revenueVnd / revenueScale) * 100
              const tooltipAlign = index === 0 ? 'left-0' : index === data.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              const isActive = activeIndex === index
              return <div key={point.date} tabIndex={0} role="img" aria-label={pointTooltip(point)} onMouseEnter={() => setActiveIndex(index)} onMouseLeave={() => setActiveIndex((current) => current === index ? null : current)} onFocus={() => setActiveIndex(index)} onBlur={() => setActiveIndex((current) => current === index ? null : current)} className="group relative min-w-0 flex-1 cursor-default outline-none focus-visible:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4608]">
                <div className={`absolute inset-x-[18%] bottom-0 rounded-t-xl bg-[#efe7dc]/50 transition-colors group-hover:bg-[#efe7dc] ${isActive ? 'bg-[#efe7dc]' : ''}`} />
                <div className="absolute inset-x-[28%] bottom-0 rounded-t-xl bg-[#9a3412] transition-all duration-300 group-hover:bg-[#7c2a0e]" style={{ height: `${revenueHeight}%`, minHeight: point.revenueVnd > 0 ? 6 : 0 }} />
                {isActive && <div role="tooltip" className={`absolute -top-2 z-30 w-max max-w-[min(240px,70vw)] -translate-y-full rounded-xl bg-[#2c221e] px-3 py-2 text-xs text-[#faf6f0] shadow-lg ${tooltipAlign}`}><p className="font-semibold">{point.label} <span className="font-normal text-white/70">({point.rangeLabel})</span></p><p className="mt-1">Doanh thu: {currency.format(point.revenueVnd)}</p><p>Số đơn: {point.orderCount}</p></div>}
              </div>
            })}
          </div>
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            {linePath && <path d={linePath} fill="none" stroke="#2c221e" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>}
          </svg>
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {points.map((point, index) => <span key={data[index].date} className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9a3412] ring-2 ring-[#faf6f0]" style={{ left: `${point.xPercent}%`, top: `${point.y}%` }}/>) }
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-7 min-w-0">
          {data.map((point, index) => <span key={point.date} className={`min-w-0 flex-1 truncate px-px text-center text-[8px] text-muted sm:text-[10px] ${activeIndex === index ? 'font-semibold text-[#9a4608]' : ''}`} title={point.rangeLabel}>{point.label}</span>)}
        </div>
      </div>
      <div className="relative h-[260px] text-right text-[8px] tabular-nums text-muted sm:text-[10px]" aria-hidden="true"><span className="absolute left-0 top-14">{maxOrders.toLocaleString('vi-VN')}</span><span className="absolute bottom-9 left-0">0</span></div>
    </div>
  </div>
}
export function OverviewPage() {
  const [period, setPeriod] = useState<Dashboard['period']>('7d')
  const [quickSearch, setQuickSearch] = useState('')
  const [orderTab, setOrderTab] = useState('all')
  const [restockBook, setRestockBook] = useState<Dashboard['lowStockBooks'][number] | null>(null)
  const navigate = useNavigate()
  const query = useQuery({ queryKey: ['admin-dashboard', period], queryFn: () => adminApi.dashboard(period), refetchInterval: 60_000 })
  const dashboard = query.data

  if (query.isLoading) return <div role="status" className="rounded-xl border border-border bg-white p-8 text-sm text-muted">Đang tải dữ liệu tổng quan…</div>
  if (query.isError || !dashboard) return <section role="alert" className="rounded-xl border border-red-200 bg-white p-6"><p className="font-medium text-red-800">Chưa tải được dữ liệu tổng quan</p><p className="mt-1 text-sm text-muted">{apiErrorMessage(query.error)}</p><button onClick={() => void query.refetch()} className="mt-4 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-white hover:bg-amber-hover">Thử lại</button></section>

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
      <article className="min-w-0 rounded-xl border border-border bg-white p-5 md:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Doanh thu & đơn hàng</h2><p className="mt-1 text-xs text-muted">So sánh doanh thu đã thanh toán và số đơn theo kỳ.</p></div><div className="flex rounded-xl border border-border bg-[#fcf9f7] p-1" aria-label="Kỳ thống kê">{([['7d', 'Tuần này'], ['30d', 'Tháng này'], ['year', 'Năm nay']] as const).map(([value, label]) => <button key={value} onClick={() => setPeriod(value)} className={`min-h-8 rounded-lg px-2.5 text-[10px] font-medium transition sm:px-3 ${period === value ? 'bg-white text-amber' : 'text-muted hover:text-ink'}`}>{label}</button>)}</div></div><Chart data={dashboard.series}/><div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-muted"><span className="inline-flex items-center gap-2"><i className="h-3 w-2 rounded-t-lg bg-[#9a3412]"/>Doanh thu (VND)</span><span className="inline-flex items-center gap-2"><span className="relative flex h-3 w-5 items-center"><i className="h-0.5 w-full bg-[#2c221e]"/><i className="absolute left-2 size-2 rounded-full bg-[#9a4608] ring-1 ring-[#faf6ee]"/></span>Số đơn</span><span className="ml-auto">{period === 'year' ? 'Theo tháng' : period === '30d' ? 'Theo tuần trong tháng' : 'Theo ngày trong tuần'}</span></div></article>

      <article className="rounded-xl border border-border bg-white p-5 md:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Sách sắp hết hàng</h2><p className="mt-1 text-xs text-muted">Tồn kho chạm ngưỡng cảnh báo.</p></div><Link to="/books?stock=low_stock" className="shrink-0 text-[11px] font-semibold text-amber hover:text-amber-hover">Xem tất cả</Link></div><div className="mt-4 divide-y divide-border">{dashboard.lowStockBooks.length ? dashboard.lowStockBooks.slice(0, 4).map((book) => <StockRow key={book.id} book={book} onRestock={() => setRestockBook(book)}/>) : <p className="py-7 text-center text-xs text-muted">Không có sách sắp hết.</p>}</div></article>
    </section>

    <section className="mt-5 overflow-hidden rounded-xl border border-border bg-white"><div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4 md:px-6"><div><h2 className="font-display text-xl font-semibold">Đơn hàng gần đây</h2><p className="mt-1 text-xs text-muted">Mười đơn phát sinh gần nhất trên hệ thống.</p></div><div className="flex gap-1 overflow-x-auto rounded-xl bg-[#faf7f5] p-1">{[['all', 'Tất cả'], ['pending', 'Chờ xử lý'], ['shipping', 'Đang giao'], ['done', 'Hoàn thành']].map(([value, label]) => <button key={value} onClick={() => setOrderTab(value)} className={`min-h-8 shrink-0 rounded-lg px-3 text-[10px] font-medium ${orderTab === value ? 'bg-white text-amber' : 'text-muted hover:text-ink'}`}>{label}</button>)}</div></div><div className="overflow-x-auto"><table className="w-full min-w-[870px] text-left text-xs"><thead className="bg-[#fcf9f7] text-[10px] uppercase tracking-[.1em] text-muted"><tr><th className="px-5 py-3 font-semibold md:px-6">Mã đơn</th><th className="px-4 py-3 font-semibold">Khách hàng</th><th className="px-4 py-3 font-semibold">Sản phẩm</th><th className="px-4 py-3 text-right font-semibold">Tổng tiền</th><th className="px-4 py-3 font-semibold">Trạng thái</th><th className="px-5 py-3 text-right font-semibold md:px-6">Thao tác</th></tr></thead><tbody className="divide-y divide-border">{orders.map((order) => <tr key={order.id} className="transition hover:bg-paper/60"><td className="px-5 py-3.5 font-semibold md:px-6">{order.orderNumber}</td><td className="px-4 py-3.5">{order.user.fullName}</td><td className="max-w-[250px] px-4 py-3.5"><p className="truncate">{order.items.map((item) => `${item.titleSnapshot} ×${item.quantity}`).join(', ') || '—'}</p></td><td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold">{currency.format(order.totalVnd)}</td><td className="px-4 py-3.5"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium ${statusTone[order.status] ?? 'bg-stone-100 text-stone-600'}`}>{statusLabel[order.status] ?? order.status}</span></td><td className="px-5 py-3.5 text-right md:px-6"><Link to={`/orders/${order.id}`} className="font-medium text-amber hover:underline">Xem</Link><span className="px-2 text-border">·</span><Link to={`/orders/${order.id}`} className="font-medium text-muted hover:text-amber">Sửa</Link></td></tr>)}</tbody></table>{orders.length === 0 && <p className="px-6 py-8 text-center text-sm text-muted">Không có đơn hàng trong trạng thái này.</p>}</div></section>
    {restockBook && <StockModal book={restockBook} onClose={() => setRestockBook(null)}/>}
  </div>
}

function Kpi({ title, value, note, icon: Icon, positive }: { title: string; value: string; note: string; icon: typeof Users; positive?: boolean }) {
  return <article className="rounded-xl border border-border bg-white p-5"><div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-muted">{title}</p><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#faf2ee] text-amber"><Icon size={17}/></span></div><p className="mt-4 truncate font-display text-[24px] font-semibold tracking-tight" title={value}>{value}</p><p className={`mt-2 flex min-h-4 items-center gap-1 text-[10px] ${positive === undefined ? 'text-muted' : positive ? 'text-emerald-700' : 'text-red-700'}`}><ArrowUpRight size={12}/>{note}</p></article>
}

function StockRow({ book, onRestock }: { book: Dashboard['lowStockBooks'][number]; onRestock: () => void }) {
  return <div className="flex items-center gap-3 py-3 first:pt-0"><div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#faf2ee]">{book.coverUrl ? <img src={book.coverUrl} alt={`Bìa ${book.title}`} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }}/> : <BookOpen size={17} className="text-amber"/>}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{book.title}</p><p className="mt-0.5 truncate text-[10px] text-muted">{book.author}</p><span className="mt-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[9px] font-semibold text-red-700">Còn {book.stock} cuốn</span></div><button onClick={onRestock} className="shrink-0 rounded-lg border border-border px-2.5 py-2 text-[10px] font-semibold hover:border-amber hover:text-amber">Nhập kho</button></div>
}
