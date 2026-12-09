import { useQuery } from '@tanstack/react-query'
import { BookOpen, ChevronRight, LayoutDashboard, LogOut, Menu, Newspaper, Settings, ShoppingBag, Tags, Users, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { adminApi } from '../../lib/api'
import { useAdminAuth } from '../../features/auth/auth-context'

const navigation = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/books', label: 'Quản lý Sách', icon: BookOpen },
  { to: '/orders', label: 'Đơn hàng', icon: ShoppingBag },
  { to: '/categories', label: 'Thể loại', icon: Tags },
  { to: '/customers', label: 'Khách hàng', icon: Users },
  { to: '/editorial', label: 'Góc biên tập', icon: Newspaper },
  { to: '/settings', label: 'Cài đặt', icon: Settings },
]

function Brand() {
  return <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-[#faf2ee] text-amber"><BookOpen size={20}/></span><div className="min-w-0"><p className="truncate font-display text-[16px] font-semibold leading-tight">Hiệu Sách</p><p className="truncate font-display text-[16px] font-semibold leading-tight text-amber">Văn Chương</p></div><span className="ml-auto rounded-[6px] bg-[#f6e9df] px-2 py-1 text-[10px] font-semibold uppercase tracking-[.1em] text-amber">Admin</span></div>
}

function Navigation({ pendingCount, onNavigate }: { pendingCount: number; onNavigate?: () => void }) {
  return <nav aria-label="Điều hướng quản trị" className="space-y-1.5">{navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-[8px] px-3.5 text-[13px] font-medium transition-all duration-200 ${isActive ? 'bg-amber text-white' : 'text-[#514943] hover:bg-[#f8eee8] hover:text-ink'}`}><Icon size={17} strokeWidth={1.8}/><span className="flex-1">{label}</span>{to === '/orders' && pendingCount > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-white/20 px-1.5 text-[10px] font-semibold leading-5">{pendingCount > 99 ? '99+' : pendingCount}</span>}</NavLink>)}</nav>
}

function SidebarContents({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAdminAuth()
  const navigate = useNavigate()
  const dashboard = useQuery({ queryKey: ['admin-dashboard', '7d'], queryFn: () => adminApi.dashboard('7d'), retry: false, refetchInterval: 60_000 })
  const signOut = async () => { try { await logout() } finally { navigate('/login', { replace: true }) } }

  return <div className="flex h-full flex-col px-4 py-5">
    <div className="border-b border-border px-1 pb-5"><Brand/></div>
    <div className="py-5"><p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.16em] text-muted">Vận hành hiệu sách</p><Navigation pendingCount={dashboard.data?.pendingOrderCount ?? 0} onNavigate={onNavigate}/></div>
    <div className="mt-auto border-t border-border pt-4">
      <div className="flex items-center gap-3 px-2 pb-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f4e7de] text-sm font-semibold text-amber">{user?.fullName.slice(0, 1).toLocaleUpperCase('vi-VN') || 'A'}</span><div className="min-w-0"><p className="truncate text-xs font-semibold">{user?.fullName || 'Quản trị viên'}</p><p className="mt-0.5 text-[10px] text-muted">Quản trị viên</p></div></div>
      <button onClick={() => void signOut()} className="flex min-h-10 w-full items-center gap-2 rounded-[8px] px-3 text-left text-xs font-medium text-muted transition hover:bg-[#f8eee8] hover:text-amber"><LogOut size={16}/>Đăng xuất</button>
    </div>
  </div>
}

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  return <div className="min-h-screen bg-paper text-ink">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-white lg:block"><SidebarContents/></aside>
    <header className="sticky top-0 z-20 border-b border-border bg-white px-4 py-3 lg:hidden"><div className="flex items-center justify-between gap-4"><Brand/><button type="button" onClick={() => setMobileOpen((open) => !open)} className="grid size-10 place-items-center rounded-[8px] border border-border" aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={mobileOpen}>{mobileOpen ? <X size={18}/> : <Menu size={18}/>}</button></div>{mobileOpen && <div className="mt-4 border-t border-border pt-4"><SidebarContents onNavigate={() => setMobileOpen(false)}/></div>}</header>
    <main className="min-h-screen lg:ml-64"><div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8 xl:px-10"><div className="mb-7 flex items-center gap-2 text-xs text-muted"><span>Hiệu Sách Văn Chương</span><ChevronRight size={14}/><span className="font-medium text-ink">Không gian quản trị</span></div><div className="animate-fade-up"><Outlet/></div></div></main>
  </div>
}
