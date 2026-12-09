import { useQuery } from '@tanstack/react-query'
import { Bell, BookPlus, Check, CircleAlert, ClipboardCheck, Search, X } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../lib/api'

export function NotificationMenu() {
  const [open, setOpen] = useState(false)
  const dashboard = useQuery({ queryKey: ['admin-dashboard', '7d'], queryFn: () => adminApi.dashboard('7d'), retry: false, refetchInterval: 60_000 })
  const data = dashboard.data
  const pendingOrders = data?.recentOrders.filter((order) => ['PLACED', 'PENDING_PAYMENT'].includes(order.status)).slice(0, 3) ?? []
  const warningCount = (data?.pendingOrderCount ?? 0) + (data?.stockSummary.lowStock ?? 0) + (data?.stockSummary.outOfStock ?? 0)
  return <div className="relative">
    <button onClick={() => setOpen((value) => !value)} className="relative grid size-10 place-items-center rounded-[8px] border border-border bg-white text-muted transition hover:border-amber hover:text-amber" aria-label={`Thông báo${warningCount ? `, ${warningCount} cảnh báo` : ''}`} aria-expanded={open}><Bell size={17}/>{warningCount > 0 && <span className="absolute -right-1 -top-1 grid min-w-[17px] place-items-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-[17px] text-white">{warningCount > 99 ? '99+' : warningCount}</span>}</button>
    {open && <><button className="fixed inset-0 z-30 cursor-default" aria-label="Đóng thông báo" onClick={() => setOpen(false)}/><div className="absolute right-0 top-12 z-40 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-[8px] border border-border bg-white"><div className="flex items-center justify-between border-b border-border px-4 py-3"><div><p className="text-sm font-semibold">Thông báo vận hành</p><p className="mt-0.5 text-[10px] text-muted">Đơn cần xác nhận và tồn kho thấp</p></div><button onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-[6px] text-muted hover:bg-paper" aria-label="Đóng"><X size={15}/></button></div>
      {pendingOrders.length > 0 && <div className="border-b border-border p-3"><p className="mb-1 flex items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-[.1em] text-muted"><ClipboardCheck size={13} className="text-amber"/>Đơn chờ xử lý</p>{pendingOrders.map((order) => <Link key={order.id} to={`/orders/${order.id}`} onClick={() => setOpen(false)} className="flex items-center justify-between rounded-[6px] px-2 py-2 text-xs hover:bg-paper"><span className="font-medium">{order.orderNumber} · {order.user.fullName}</span><span className="text-amber">{order.status === 'PENDING_PAYMENT' ? 'Chờ thanh toán' : 'Đơn mới'}</span></Link>)}</div>}
      <div className="p-3"><p className="mb-1 flex items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-[.1em] text-muted"><CircleAlert size={13} className="text-red-600"/>Sách cần bổ sung kho</p>{data?.lowStockBooks.length ? data.lowStockBooks.slice(0, 4).map((book) => <Link key={book.id} to="/books?stock=low_stock" onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 rounded-[6px] px-2 py-2 text-xs hover:bg-paper"><span className="truncate font-medium">{book.title}</span><span className="shrink-0 text-red-700">Còn {book.stock}</span></Link>) : <p className="px-2 py-3 text-xs text-muted">Không có cảnh báo tồn kho.</p>}</div>
      {warningCount === 0 && <p className="flex items-center gap-2 border-t border-border px-4 py-3 text-xs text-emerald-700"><Check size={14}/>Mọi thứ đang ổn định.</p>}
    </div></>}
  </div>
}

export function AdminPageHeader({ title, description, searchPlaceholder, searchValue, onSearchChange, onSearchSubmit, searchResults }: {
  title: string; description: string; searchPlaceholder?: string; searchValue?: string; onSearchChange?: (value: string) => void; onSearchSubmit?: (value: string) => void; searchResults?: ReactNode
}) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-amber">Bảng điều khiển</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.02em]">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p></div>
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      {searchPlaceholder && <div className="relative flex min-w-[240px] flex-1 flex-col sm:w-[300px] sm:flex-none"><form onSubmit={(event) => { event.preventDefault(); onSearchSubmit?.(searchValue ?? '') }} role="search" className="flex h-10 items-center gap-2 rounded-[8px] border border-border bg-white px-3 text-muted transition focus-within:border-amber"><Search size={16}/><input value={searchValue ?? ''} onChange={(event) => onSearchChange?.(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-muted"/></form>{searchResults}</div>}
      <NotificationMenu/>
      <Link to="/books/new" className="inline-flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-amber px-3.5 text-xs font-semibold text-white transition hover:bg-amber-hover sm:flex-none"><BookPlus size={15}/>Thêm sách mới</Link>
    </div>
  </div>
}
