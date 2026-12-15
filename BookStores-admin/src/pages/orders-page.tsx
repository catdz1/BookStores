import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowRight, ClipboardList, FileDown, LoaderCircle, Plus, Printer, Search, ShoppingBag, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NotificationMenu } from '../components/admin-page-header'
import { AdminPagination } from '../components/admin-pagination'
import { GhnAddressFields } from '../components/ghn-address-fields'
import { adminApi, apiErrorMessage, type AdminBook, type OrderStatus } from '../lib/api'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })
const orderTimeFormat = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })
const orderDayFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: 'short', year: 'numeric' })
const statusLabels: Record<OrderStatus, string> = { PENDING_PAYMENT: 'Chờ thanh toán', PLACED: 'Chờ xử lý', PROCESSING: 'Đã xác nhận', SHIPPED: 'Đang giao', DELIVERED: 'Hoàn thành', CANCELLED: 'Đã hủy' }
const statusTones: Record<OrderStatus, string> = { PENDING_PAYMENT: 'bg-orange-50 text-orange-800', PLACED: 'bg-amber-50 text-amber-800', PROCESSING: 'bg-blue-50 text-blue-800', SHIPPED: 'bg-violet-50 text-violet-800', DELIVERED: 'bg-emerald-50 text-emerald-800', CANCELLED: 'bg-red-50 text-red-700' }
const tabs: Array<{ label: string; value: string }> = [
  { label: 'Tất cả', value: '' }, { label: 'Chờ xử lý', value: 'PLACED,PENDING_PAYMENT' }, { label: 'Đã xác nhận', value: 'PROCESSING' },
  { label: 'Đang giao', value: 'SHIPPED' }, { label: 'Hoàn thành', value: 'DELIVERED' }, { label: 'Đã hủy', value: 'CANCELLED' },
]

function StatusBadge({ status }: { status: OrderStatus }) { return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusTones[status]}`}>{statusLabels[status]}</span> }
const carrierLabels: Record<string, string> = { GHN: 'Giao Hàng Nhanh (GHN)', LALAMOVE: 'Lalamove', AHAMOVE: 'AhaMove' }

export function OrdersPage() {
  const [tab, setTab] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [time, setTime] = useState('all')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const previousStatuses = useRef<Map<string, OrderStatus> | null>(null)
  const [vnpayCancellationNotice, setVnpayCancellationNotice] = useState<{ orderNumber: string; reason: string } | null>(null)
  const ordersQuery = useQuery({ queryKey: ['admin-orders', query, tab, time, paymentMethod, page], queryFn: () => {
    const from = time === '7d' || time === '30d' ? new Date(Date.now() - (time === '7d' ? 6 : 29) * 86_400_000).toISOString() : undefined
    return adminApi.orders({ q: query || undefined, status: tab || undefined, paymentMethod: paymentMethod || undefined, from, page, limit: 12 })
  }, refetchInterval: 5000, refetchOnWindowFocus: true })
  const response = ordersQuery.data
  const orders = response?.items ?? []
  const counts = response?.statusCounts ?? {}
  const total = response?.pagination.total ?? 0
  const pages = response?.pagination.pages ?? 1
  useEffect(() => { const id = window.setTimeout(() => { setQuery(search.trim()); setPage(1) }, 250); return () => window.clearTimeout(id) }, [search])
  useEffect(() => { setSelected([]) }, [query, tab, time, paymentMethod])
  useEffect(() => {
    if (!response) return
    const previous = previousStatuses.current
    if (previous) {
      const cancelled = orders.find((order) => order.status === 'CANCELLED' && previous.get(order.id) !== 'CANCELLED' && order.paymentMethod === 'VNPAY' && order.paymentStatus === 'FAILED')
      if (cancelled) setVnpayCancellationNotice({ orderNumber: cancelled.orderNumber, reason: cancelled.notes?.find((note) => note.content.toLocaleLowerCase('vi-VN').includes('vnpay'))?.content ?? 'Thanh toán VNPay không hoàn tất; hệ thống đã hoàn kho và lượt ưu đãi.' })
    }
    previousStatuses.current = new Map(orders.map((order) => [order.id, order.status]))
  }, [response, orders])

  const exportCsv = async () => {
    if (exporting) return
    setExporting(true); setExportError('')
    try {
      const from = time === '7d' || time === '30d' ? new Date(Date.now() - (time === '7d' ? 6 : 29) * 86_400_000).toISOString() : undefined
      const filters = { q: query || undefined, status: tab || undefined, paymentMethod: paymentMethod || undefined, from, limit: 100 }
      const firstPage = await adminApi.orders({ ...filters, page: 1 })
      const allOrders = [...firstPage.items]
      for (let currentPage = 2; currentPage <= firstPage.pagination.pages; currentPage += 1) {
        const result = await adminApi.orders({ ...filters, page: currentPage })
        allOrders.push(...result.items)
      }
      const exportRows = selected.length ? allOrders.filter((order) => selected.includes(order.id)) : allOrders
      const safe = (value: unknown) => {
        const text = String(value ?? '')
        const protectedText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text
        return `"${protectedText.replace(/"/g, '""')}"`
      }
      const rows = [['Mã đơn', 'Khách hàng', 'Số điện thoại', 'Sản phẩm', 'Ngày đặt', 'Tổng tiền', 'Thanh toán', 'Trạng thái', 'Đơn vị vận chuyển', 'Mã vận đơn'], ...exportRows.map((order) => [order.orderNumber, order.user.fullName, order.phone, order.items.map((item) => `${item.titleSnapshot} x${item.quantity}`).join('; '), dateFormat.format(new Date(order.createdAt)), order.totalVnd, order.paymentMethod, statusLabels[order.status], carrierLabels[order.shippingProvider ?? order.carrierName ?? ''] ?? order.carrierName ?? '', order.trackingCode ?? ''])]
      const csv = `\uFEFF${rows.map((row) => row.map(safe).join(',')).join('\r\n')}`
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a'); link.href = url; link.download = 'bookstores-orders.csv'; link.click(); URL.revokeObjectURL(url)
    } catch (error) {
      setExportError(apiErrorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  const stats = [
    { label: 'Tổng đơn hàng', value: response?.completedOrdersTotal ?? 0, note: 'Đã giao hoàn thành', icon: ClipboardList },
    { label: 'Chờ xử lý', value: (counts.PLACED ?? 0) + (counts.PENDING_PAYMENT ?? 0), note: 'Đơn mới cần kiểm tra', icon: ShoppingBag },
    { label: 'Đang giao', value: counts.SHIPPED ?? 0, note: 'Đang trên đường tới khách', icon: ArrowDown },
    { label: 'Hoàn thành', value: counts.DELIVERED ?? 0, note: 'Giao thành công', icon: ArrowRight },
  ]
  return <div>
    {vnpayCancellationNotice && <div role="status" className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs text-orange-950"><div><strong>Đơn hàng #{vnpayCancellationNotice.orderNumber} đã tự động hủy do giao dịch VNPay chưa hoàn tất.</strong><p className="mt-1">{vnpayCancellationNotice.reason}</p></div><button type="button" onClick={() => setVnpayCancellationNotice(null)} className="rounded-lg px-2 py-1 font-semibold hover:bg-orange-100" aria-label="Đóng thông báo">Đóng</button></div>}
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-amber">Vận hành cửa hàng</p><h1 className="mt-2 font-display text-3xl font-semibold">Quản lý Đơn hàng</h1><p className="mt-2 text-sm text-muted">Theo dõi thanh toán, tiến trình giao hàng và thông tin người nhận.</p></div>
      <div className="flex w-full items-center gap-2 sm:w-auto"><label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-white px-3 text-muted focus-within:border-amber sm:w-[300px]"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm mã đơn, tên khách hàng, SĐT..." aria-label="Tìm đơn hàng" className="min-w-0 flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"/></label><NotificationMenu/><button onClick={() => setCreateOpen(true)} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-amber px-3.5 text-xs font-semibold text-white hover:bg-amber-hover"><Plus size={16}/>Tạo đơn hàng</button></div>
    </header>
    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, note, icon: Icon }) => <article key={label} className="rounded-xl border border-border bg-white p-4"><div className="flex items-start justify-between"><p className="text-xs font-medium text-muted">{label}</p><span className="grid size-9 place-items-center rounded-xl bg-[#faf2ee] text-amber"><Icon size={17}/></span></div><p className="mt-3 font-display text-2xl font-semibold">{ordersQuery.isLoading ? '—' : value.toLocaleString('vi-VN')}</p><p className="mt-1 text-[10px] text-muted">{note}</p></article>)}</section>
    <section className="overflow-hidden rounded-xl border border-border bg-white">
      <div className="border-b border-border px-4 pt-4 md:px-5"><div className="flex gap-1 overflow-x-auto">{tabs.map(({ label, value }) => { const count = value === '' ? Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0) : value.includes(',') ? (counts.PLACED ?? 0) + (counts.PENDING_PAYMENT ?? 0) : counts[value as OrderStatus] ?? 0; return <button key={value || 'all'} onClick={() => { setTab(value); setPage(1) }} className={`flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-[11px] font-medium transition ${tab === value ? 'border-amber text-amber' : 'border-transparent text-muted hover:text-ink'} rounded-xl`}>{label}<span className={`rounded-full px-1.5 py-0.5 text-[9px] ${tab === value ? 'bg-[#faf2ee]' : 'bg-stone-100'}`}>{count}</span></button> })}</div>
        <div className="flex flex-wrap items-center justify-between gap-3 py-3"><p className="text-xs text-muted">{total.toLocaleString('vi-VN')} đơn hàng phù hợp</p><div className="flex flex-wrap items-center gap-2"><select aria-label="Lọc thời gian" value={time} onChange={(event) => { setTime(event.target.value); setPage(1) }} className="h-9 rounded-xl border border-border bg-white px-3 text-[11px] outline-none focus:border-amber"><option value="all">Tất cả thời gian</option><option value="7d">7 ngày qua</option><option value="30d">30 ngày qua</option></select><select aria-label="Lọc phương thức thanh toán" value={paymentMethod} onChange={(event) => { setPaymentMethod(event.target.value); setPage(1) }} className="h-9 rounded-xl border border-border bg-white px-3 text-[11px] outline-none focus:border-amber"><option value="">Tất cả thanh toán</option><option value="COD">COD</option><option value="VNPAY">VNPay</option></select><button onClick={() => void exportCsv()} disabled={exporting || (!orders.length && !selected.length)} className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-white px-3 text-[11px] font-semibold transition hover:border-amber hover:text-amber disabled:opacity-50"><FileDown size={14}/>{exporting ? 'Đang xuất...' : 'Xuất báo cáo'}</button></div></div>{exportError && <p role="alert" className="border-b border-border pb-3 text-xs text-red-700">{exportError}</p>}
      </div>
      <div className="overflow-hidden"><table className="w-full table-fixed text-left text-[11px]"><colgroup><col style={{width:'3%'}}/><col style={{width:'9%'}}/><col style={{width:'16%'}}/><col style={{width:'17%'}}/><col style={{width:'10%'}}/><col style={{width:'12%'}}/><col style={{width:'10%'}}/><col style={{width:'10%'}}/><col style={{width:'13%'}}/></colgroup><thead className="bg-[#fcf9f7] text-[10px] uppercase tracking-[.06em] text-muted"><tr><th className="px-2 py-3"><input type="checkbox" aria-label="Chọn tất cả đơn hàng đang hiển thị" checked={orders.length > 0 && orders.every((order) => selected.includes(order.id))} onChange={(event) => setSelected(event.target.checked ? orders.map((order) => order.id) : [])}/></th>{['Mã đơn', 'Khách hàng', 'Sản phẩm', 'Ngày đặt', 'Tổng tiền', 'Thanh toán', 'Trạng thái', 'Thao tác'].map((label) => <th key={label} className="px-2 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-border">{orders.map((order) => <tr key={order.id} className="hover:bg-paper/60"><td className="px-2 py-3.5"><input type="checkbox" aria-label={`Chọn ${order.orderNumber}`} checked={selected.includes(order.id)} onChange={(event) => setSelected((items) => event.target.checked ? [...items, order.id] : items.filter((id) => id !== order.id))}/></td><td className="px-2 py-3.5"><Link title={`#${order.orderNumber}`} to={`/orders/${order.id}`} className="block truncate font-semibold text-amber hover:underline">#{order.orderNumber.length > 10 ? order.orderNumber.slice(-8) : order.orderNumber}</Link></td><td className="min-w-0 px-2 py-3.5"><p className="truncate font-medium" title={order.user.fullName}>{order.user.fullName}</p><p className="mt-1 truncate text-[10px] text-muted" title={`${order.phone} · ${order.user.email}`}>{order.phone} · {order.user.email}</p></td><td className="min-w-0 px-2 py-3.5"><p className="truncate" title={order.items.map((item) => item.titleSnapshot).join(', ')}>{order.items[0]?.titleSnapshot ?? '—'}{order.items.length > 1 && <span className="ml-1 text-muted">+ {order.items.length - 1}</span>}</p></td><td className="whitespace-nowrap px-2 py-3.5 text-muted"><p className="font-medium text-ink">{orderTimeFormat.format(new Date(order.createdAt))}</p><p className="mt-1 text-[9px]">{orderDayFormat.format(new Date(order.createdAt))}</p></td><td className="px-2 py-3.5 font-semibold"><p className="truncate" title={currency.format(order.totalVnd)}>{currency.format(order.totalVnd)}</p><p className="mt-1 truncate text-[9px] font-normal text-muted" title={`${carrierLabels[order.shippingProvider ?? order.carrierName ?? ''] ?? order.carrierName ?? 'Chưa rõ hãng'} · ${currency.format(order.shippingVnd)}`}>{carrierLabels[order.shippingProvider ?? order.carrierName ?? ''] ?? order.carrierName ?? 'Chưa rõ hãng'} · {currency.format(order.shippingVnd)}</p></td><td className="px-2 py-3.5"><span className="font-medium">{order.paymentMethod === 'COD' ? 'COD' : 'VNPay'}</span><p className="mt-1 truncate text-[9px] text-muted" title={order.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}>{order.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}</p></td><td className="px-2 py-3.5"><StatusBadge status={order.status}/></td><td className="px-2 py-3.5"><div className="flex items-center gap-1"><Link title="Quản lý đơn" to={`/orders/${order.id}`} className="inline-flex min-h-8 min-w-0 items-center justify-center truncate rounded-xl bg-[#f3ece0] px-2 font-semibold text-amber hover:bg-amber hover:text-white">Quản lý đơn</Link><button title="In hóa đơn" onClick={() => window.open(`/orders/${order.id}?print=1`, '_blank', 'noopener,noreferrer')} className="inline-grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-[#faf2ee] hover:text-amber" aria-label={`In đơn ${order.orderNumber}`}><Printer size={15}/></button></div></td></tr>)}</tbody></table>
        {ordersQuery.isLoading && <div className="grid min-h-40 place-items-center text-amber"><LoaderCircle className="animate-spin"/></div>}{ordersQuery.isError && <p role="alert" className="p-5 text-sm text-red-700">{apiErrorMessage(ordersQuery.error)}</p>}{!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 && <p className="px-5 py-12 text-center text-sm text-muted">Không có đơn hàng phù hợp.</p>}
      </div>
      <AdminPagination page={page} totalPages={pages} onPageChange={setPage} disabled={ordersQuery.isLoading} extraText={selected.length ? `Đã chọn ${selected.length} đơn` : `${total.toLocaleString('vi-VN')} đơn hàng phù hợp`}/>
    </section>
    {createOpen && <CreateOrderModal onClose={() => setCreateOpen(false)}/>}
  </div>
}

const initialAddress = { recipient: '', phone: '', province: '', provinceId: 0, district: '', districtId: 0, ward: '', wardCode: '', street: '', customerNote: '' }
function CreateOrderModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate(); const queryClient = useQueryClient()
  const [customerSearch, setCustomerSearch] = useState(''); const [bookSearch, setBookSearch] = useState(''); const [customerId, setCustomerId] = useState(''); const [paymentMethod, setPaymentMethod] = useState<'COD' | 'VNPAY'>('COD'); const [shippingProvider, setShippingProvider] = useState<'GHN'|'LALAMOVE'|'AHAMOVE'>('GHN')
  const [address, setAddress] = useState(initialAddress); const [quantities, setQuantities] = useState<Record<string, number>>({})
  const customers = useQuery({ queryKey: ['admin-customers', 'order-create', customerSearch], queryFn: () => adminApi.customers({ q: customerSearch || undefined, page: 1, limit: 8 }) })
  const books = useQuery({ queryKey: ['admin-books', 'order-create', bookSearch], queryFn: () => adminApi.books({ q: bookSearch || undefined, page: 1, limit: 8, sort: 'newest' }) })
  const selectedBooks = (books.data?.items ?? []).filter((book) => quantities[book.id])
  const allSelected = useQuery({ queryKey: ['admin-order-selected-books', Object.keys(quantities).sort().join(',')], enabled: Object.keys(quantities).some((id) => !(books.data?.items ?? []).some((book) => book.id === id)), queryFn: async () => {
    const ids = Object.keys(quantities).filter((id) => !(books.data?.items ?? []).some((book) => book.id === id))
    return Promise.all(ids.map((id) => adminApi.book(id)))
  } })
  const mergedBooks = [...selectedBooks, ...(allSelected.data ?? [])]
  const create = useMutation({ mutationFn: () => adminApi.createOrder({ userId: customerId, paymentMethod, shippingProvider, ...address, items: Object.entries(quantities).filter(([, quantity]) => quantity > 0).map(([bookId, quantity]) => ({ bookId, quantity })) }), onSuccess: async (order) => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['admin-orders'] }), queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }), queryClient.invalidateQueries({ queryKey: ['admin-books'] })]); onClose(); navigate(`/orders/${order.id}`) } })
  const addBook = (book: AdminBook) => setQuantities((current) => ({ ...current, [book.id]: Math.max(1, current[book.id] ?? 0) }))
  const changeAddress = (key: keyof typeof initialAddress, value: string | number) => setAddress((current) => ({ ...current, [key]: value }))
  const subtotal = mergedBooks.reduce((sum, book) => sum + (book.salePrice ?? book.priceVnd) * (quantities[book.id] ?? 0), 0)
  const shipmentQuantity = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0)
  const shippingQuote = useQuery({ queryKey: ['shipping-quote', address.provinceId, address.districtId, address.wardCode, address.street, subtotal, shipmentQuantity], queryFn: () => adminApi.shippingQuote({ recipient: address.recipient, phone: address.phone, province: address.province, provinceId: address.provinceId, district: address.district, districtId: address.districtId, ward: address.ward, wardCode: address.wardCode, street: address.street, subtotalVnd: subtotal, quantity: shipmentQuantity }), enabled: address.provinceId > 0 && address.districtId > 0 && Boolean(address.wardCode) && Boolean(address.recipient && address.phone && address.street) && subtotal > 0 })
  const availableShipping = shippingQuote.data ?? []
  const selectedShipping = availableShipping.find((option) => option.provider === shippingProvider)
  useEffect(() => { if (availableShipping.length && !availableShipping.some((option) => option.provider === shippingProvider)) setShippingProvider(availableShipping[0]!.provider) }, [availableShipping, shippingProvider])
  useEffect(() => { if (address.province && !address.province.toLocaleLowerCase('vi-VN').includes('hà nội') && !address.province.toLocaleLowerCase('en-US').includes('ha noi')) setShippingProvider('GHN') }, [address.province])
  const shipping = selectedShipping?.shippingFee ?? 0
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-3" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-labelledby="create-order-title" className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-white">
    <header className="flex items-center justify-between border-b border-border px-5 py-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-amber">Quản trị đơn hàng</p><h2 id="create-order-title" className="mt-1 font-display text-2xl font-semibold">Tạo đơn hàng</h2></div><button onClick={onClose} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-paper" aria-label="Đóng"><X size={18}/></button></header>
    <form onSubmit={(event) => { event.preventDefault(); create.mutate() }} className="grid min-h-0 flex-1 gap-0 overflow-y-auto lg:grid-cols-[1.15fr_.85fr]">
      <div className="space-y-5 border-b border-border p-5 lg:border-b-0 lg:border-r">
        <section><h3 className="font-display text-lg font-semibold">Khách hàng & sách</h3><label className="mt-3 block text-[11px] font-semibold">Tìm khách hàng đang hoạt động<input required value={customerSearch} onChange={(event) => { setCustomerSearch(event.target.value); setCustomerId('') }} placeholder="Tên, email hoặc số điện thoại" className="mt-1.5 h-10 w-full rounded-xl border border-border px-3 text-xs font-normal outline-none focus:border-amber"/></label><div className="mt-2 max-h-28 divide-y divide-border overflow-y-auto rounded-xl border border-border">{customers.data?.items.filter((item) => item.isActive !== false).map((item) => <button key={item.id} type="button" onClick={() => { setCustomerId(item.id); setAddress((old) => ({ ...old, recipient: old.recipient || item.fullName, phone: old.phone || item.phone || '' })) }} className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-paper ${customerId === item.id ? 'bg-[#faf2ee]' : ''}`}><span><b>{item.fullName}</b><small className="mt-0.5 block text-muted">{item.email} · {item.phone || 'Chưa có SĐT'}</small></span>{customerId === item.id && <span className="text-amber">Đã chọn</span>}</button>)}{customers.data?.items.filter((item) => item.isActive !== false).length === 0 && <p className="p-3 text-xs text-muted">Không tìm thấy khách hàng.</p>}</div>
          <label className="mt-4 block text-[11px] font-semibold">Tìm sách còn kinh doanh<input value={bookSearch} onChange={(event) => setBookSearch(event.target.value)} placeholder="Tên sách, tác giả, ISBN" className="mt-1.5 h-10 w-full rounded-xl border border-border px-3 text-xs font-normal outline-none focus:border-amber"/></label><div className="mt-2 max-h-40 divide-y divide-border overflow-y-auto rounded-xl border border-border">{books.data?.items.filter((book) => book.status === 'ACTIVE' && book.stock > 0).map((book) => <div key={book.id} className="flex items-center justify-between gap-3 px-3 py-2"><div className="min-w-0"><p className="truncate text-xs font-medium">{book.title}</p><p className="mt-1 text-[10px] text-muted">Còn {book.stock} · {currency.format(book.salePrice ?? book.priceVnd)}</p></div><button type="button" onClick={() => addBook(book)} className="grid size-8 shrink-0 place-items-center rounded-lg border border-border text-amber hover:bg-[#faf2ee]" aria-label={`Thêm ${book.title}`}><Plus size={15}/></button></div>)}{books.data?.items.length === 0 && <p className="p-3 text-xs text-muted">Không tìm thấy sách.</p>}</div>
        </section>
        <section><h3 className="font-display text-lg font-semibold">Sản phẩm trong đơn</h3>{mergedBooks.length ? <div className="mt-2 divide-y divide-border rounded-xl border border-border">{mergedBooks.map((book) => <div key={book.id} className="flex items-center gap-3 p-3"><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{book.title}</p><p className="mt-1 text-[10px] text-muted">{currency.format(book.salePrice ?? book.priceVnd)} / cuốn · tồn {book.stock}</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setQuantities((current) => ({ ...current, [book.id]: Math.max(1, (current[book.id] ?? 1) - 1) }))} className="grid size-7 place-items-center rounded-xl border border-border" aria-label="Giảm số lượng">−</button><span className="w-6 text-center text-xs">{quantities[book.id]}</span><button type="button" disabled={quantities[book.id] >= book.stock} onClick={() => setQuantities((current) => ({ ...current, [book.id]: Math.min(book.stock, (current[book.id] ?? 0) + 1) }))} className="grid size-7 place-items-center rounded-xl border border-border disabled:opacity-40" aria-label="Tăng số lượng">+</button></div><button type="button" onClick={() => setQuantities((current) => { const next = { ...current }; delete next[book.id]; return next })} aria-label={`Xóa ${book.title}`} className="text-muted hover:text-red-700"><X size={15}/></button></div>)}</div> : <p className="mt-2 rounded-xl bg-[#faf2ee] p-4 text-xs text-muted">Chọn ít nhất một đầu sách ở trên để thêm vào đơn.</p>}</section>
      </div>
      <div className="space-y-4 p-5"><section><h3 className="font-display text-lg font-semibold">Thông tin giao hàng</h3><div className="mt-3 grid grid-cols-2 gap-3">{([['recipient', 'Người nhận'], ['phone', 'Số điện thoại'], ['street', 'Số nhà, tên đường']] as Array<[keyof typeof initialAddress, string]>).map(([key, label]) => <label key={key} className={`text-[10px] font-semibold ${key === 'street' ? 'col-span-2' : ''}`}>{label}<input required value={String(address[key])} onChange={(event) => changeAddress(key, event.target.value)} maxLength={key === 'street' ? 200 : 120} className="mt-1 block h-9 w-full rounded-xl border border-border px-2.5 text-xs font-normal outline-none focus:border-amber"/></label>)}</div><GhnAddressFields value={{province: address.province, provinceId: address.provinceId, district: address.district, districtId: address.districtId, ward: address.ward, wardCode: address.wardCode}} onChange={(value) => setAddress((current) => ({ ...current, ...value }))}/><label className="mt-3 block text-[10px] font-semibold">Đơn vị vận chuyển<select value={shippingProvider} onChange={(event)=>setShippingProvider(event.target.value as 'GHN'|'LALAMOVE'|'AHAMOVE')} className="mt-1 block h-10 w-full rounded-xl border border-border bg-white px-3 text-xs">{(availableShipping.length?availableShipping:[{provider:'GHN',providerLabel:'Giao Hàng Nhanh (GHN)'}]).map((option)=><option key={option.provider} value={option.provider}>{option.providerLabel}</option>)}</select></label><label className="mt-3 block text-[10px] font-semibold">Ghi chú đơn hàng<textarea value={address.customerNote} onChange={(event) => changeAddress('customerNote', event.target.value)} rows={2} className="mt-1 block w-full rounded-xl border border-border p-2.5 text-xs font-normal outline-none focus:border-amber"/></label></section>
        <section><h3 className="font-display text-lg font-semibold">Phương thức thanh toán</h3><div className="mt-3 grid grid-cols-2 gap-2">{([['COD', 'Thanh toán COD'], ['VNPAY', 'Chuyển khoản VNPay']] as const).map(([value, label]) => <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-[11px] ${paymentMethod === value ? 'border-amber bg-[#faf2ee]' : 'border-border'}`}><input type="radio" name="paymentMethod" checked={paymentMethod === value} onChange={() => setPaymentMethod(value)}/>{label}</label>)}</div><p className="mt-2 text-[10px] text-muted">VNPay tạo liên kết/QR thật khi backend đã cấu hình; đơn sẽ giữ tồn kho chờ thanh toán.</p></section>
        <section className="rounded-xl border border-border bg-[#fcf9f7] p-4"><div className="flex justify-between text-xs"><span className="text-muted">Tạm tính</span><span>{currency.format(subtotal)}</span></div><div className="mt-2 flex justify-between text-xs"><span className="text-muted">{selectedShipping?.providerLabel ?? 'Shipping'}</span><span>{shippingQuote.isFetching?'Đang tính…':selectedShipping?.isFreeShipping?'Miễn phí':shippingQuote.data?currency.format(shipping):'Chọn địa chỉ GHN'}</span></div>{selectedShipping?.estimatedDeliveryDate&&<p className="mt-1 text-[10px] text-muted">Dự kiến giao {new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium'}).format(new Date(selectedShipping.estimatedDeliveryDate))} · {selectedShipping.weight}g</p>}{shippingQuote.isError&&<p role="alert" className="mt-2 text-[10px] text-red-700">Không tải được cước GHN. Hãy kiểm tra địa chỉ.</p>}<div className="mt-3 flex justify-between border-t border-border pt-3"><span className="text-xs font-semibold">Tổng thanh toán</span><b className="text-sm text-amber">{currency.format(subtotal + shipping)}</b></div></section>
        {create.isError && <p role="alert" className="text-xs text-red-700">{apiErrorMessage(create.error)}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="h-10 rounded-xl border border-border px-4 text-xs font-semibold">Hủy</button><button disabled={create.isPending || !customerId || mergedBooks.length === 0 || !Object.values(quantities).some((n) => n > 0) || !address.provinceId || !address.districtId || !address.wardCode || shippingQuote.isLoading || shippingQuote.isError} className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber px-4 text-xs font-semibold text-white hover:bg-amber-hover disabled:opacity-50">{create.isPending && <LoaderCircle size={14} className="animate-spin"/>}Tạo đơn hàng</button></div>
      </div>
    </form>
  </section></div>
}
