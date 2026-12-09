import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, BookOpen, LoaderCircle, Mail, MapPin, Phone, X } from 'lucide-react'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './features/auth/auth-context'
import { SiteFooter, SiteHeader } from './components/layout/site-header'
import type { PublicStoreSettings } from './features/api'
import { usePublicSettings } from './features/use-public-settings'

const LoginPage = lazy(() => import('./features/auth/auth-pages').then(module => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./features/auth/auth-pages').then(module => ({ default: module.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('./features/auth/auth-pages').then(module => ({ default: module.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('./features/auth/auth-pages').then(module => ({ default: module.ResetPasswordPage })))
const HomePage = lazy(() => import('./pages/storefront').then(module => ({ default: module.HomePage })))
const BooksPage = lazy(() => import('./pages/storefront').then(module => ({ default: module.BooksPage })))
const BookPage = lazy(() => import('./pages/storefront').then(module => ({ default: module.BookPage })))
const AboutPage = lazy(() => import('./pages/content').then(module => ({ default: module.AboutPage })))
const ContactPage = lazy(() => import('./pages/content').then(module => ({ default: module.ContactPage })))
const EditorialPage = lazy(() => import('./pages/content').then(module => ({ default: module.EditorialPage })))
const EditorialArticlePage = lazy(() => import('./pages/content').then(module => ({ default: module.EditorialArticlePage })))
const PolicyPage = lazy(() => import('./pages/policies').then(module => ({ default: module.PolicyPage })))
const CartPage = lazy(() => import('./pages/cart-checkout').then(module => ({ default: module.CartPage })))
const CheckoutPage = lazy(() => import('./pages/cart-checkout').then(module => ({ default: module.CheckoutPage })))
const PaymentStatusPage = lazy(() => import('./pages/cart-checkout').then(module => ({ default: module.PaymentStatusPage })))
const PaymentCancelPage = lazy(() => import('./pages/cart-checkout').then(module => ({ default: module.PaymentCancelPage })))
const AccountPage = lazy(() => import('./pages/account').then(module => ({ default: module.AccountPage })))
const OrderDetailPage = lazy(() => import('./pages/account').then(module => ({ default: module.OrderDetailPage })))
const OrdersPage = lazy(() => import('./pages/account').then(module => ({ default: module.OrdersPage })))
function StoreLayout() {
  return <div className="min-h-screen bg-background text-foreground"><SiteHeader/><Outlet/><SiteFooter/></div>
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior }) }, [pathname])
  return null
}

function ProtectedRoute() {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <div className="grid min-h-[60vh] place-items-center"><LoaderCircle className="animate-spin text-primary" size={28} aria-label="Đang kiểm tra phiên đăng nhập"/></div>
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }}/>
  return <Outlet/>
}

function NotFound() {
  return <main className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-accent">404 · Lạc trang</p><h1 className="mt-3 font-display text-4xl">Trang này chưa có trong tủ sách.</h1><Link to="/" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={16}/>Về trang chủ</Link></div></main>
}

function AppRoutes() {
  return <Suspense fallback={<div className="grid min-h-[60vh] place-items-center" role="status"><LoaderCircle className="animate-spin text-primary" size={28}/><span className="sr-only">Đang tải trang</span></div>}><Routes>
    <Route element={<StoreLayout/>}>
      <Route index element={<HomePage/>}/>
      <Route path="books" element={<BooksPage/>}/>
      <Route path="books/:slug" element={<BookPage/>}/>
      <Route path="about" element={<AboutPage/>}/>
      <Route path="contact" element={<ContactPage/>}/>
      <Route path="editorial" element={<EditorialPage/>}/>
      <Route path="editorial/:slug" element={<EditorialArticlePage/>}/>
      <Route path="shipping-policy" element={<PolicyPage/>}/>
      <Route path="return-policy" element={<PolicyPage/>}/>
      <Route path="terms" element={<PolicyPage/>}/>
      <Route path="login" element={<LoginPage/>}/>
      <Route path="register" element={<RegisterPage/>}/>
      <Route path="forgot-password" element={<ForgotPasswordPage/>}/>
      <Route path="reset-password" element={<ResetPasswordPage/>}/>
      <Route path="cart" element={<CartPage/>}/>
      <Route path="payment/return" element={<PaymentStatusPage/>}/>
      <Route path="payment/cancel" element={<PaymentCancelPage/>}/>
      <Route element={<ProtectedRoute/>}>
        <Route path="checkout" element={<CheckoutPage/>}/>
        <Route path="account" element={<AccountPage/>}/>
        <Route path="account/orders" element={<OrdersPage/>}/>
        <Route path="account/orders/:id" element={<OrderDetailPage/>}/>
      </Route>
      <Route path="*" element={<NotFound/>}/>
    </Route>
  </Routes></Suspense>
}

function MaintenanceScreen({ settings, onRetry, isChecking }: { settings: PublicStoreSettings; onRetry: () => void; isChecking: boolean }) {
  return <main className="grid min-h-screen place-items-center bg-background px-5 py-12 text-foreground">
    <section className="w-full max-w-2xl border border-[#d6c7b2] bg-card px-6 py-10 text-center sm:px-12 sm:py-14">
      <span className="mx-auto grid size-14 place-items-center border border-[#d6c7b2] bg-subtle text-primary"><BookOpen size={25}/></span>
      <p className="mt-6 text-[10px] font-semibold uppercase tracking-[.22em] text-primary">{settings.storeName}</p>
      <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Hiệu sách đang tạm dừng để bảo trì hệ thống</h1>
      <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-muted">Chúng tôi đang hoàn thiện hệ thống để phục vụ bạn tốt hơn. Vui lòng quay lại sau; đội ngũ hiệu sách luôn sẵn lòng hỗ trợ.</p>
      <div className="mx-auto mt-8 grid max-w-lg gap-3 border-t border-border pt-6 text-left text-sm sm:grid-cols-3">
        <p className="flex items-center gap-2 text-muted"><Phone size={15} className="shrink-0 text-primary"/>{settings.hotline}</p>
        <p className="flex items-center gap-2 text-muted"><Mail size={15} className="shrink-0 text-primary"/>{settings.email}</p>
        <p className="flex items-center gap-2 text-muted sm:col-span-3 sm:justify-center"><MapPin size={15} className="shrink-0 text-primary"/>{settings.address}</p>
      </div>
      <button type="button" onClick={onRetry} disabled={isChecking} className="mt-8 inline-flex min-h-11 items-center justify-center border border-[#9a4608] bg-[#9a4608] px-6 text-sm font-semibold text-[#faf6ee] transition-colors hover:bg-[#7c3605] disabled:cursor-wait disabled:opacity-70">{isChecking ? 'Đang kiểm tra…' : 'Kiểm tra lại'}</button>
    </section>
  </main>
}

function AppContent() {
  const settings = usePublicSettings({ pollWhileMaintaining: true })
  const schedule = settings.data?.scheduledMaintenanceAt ?? null
  const [dismissedSchedule, setDismissedSchedule] = useState(() => {
    try { return window.sessionStorage.getItem('maintenance_notice_dismissed_at') }
    catch { return null }
  })
  useEffect(() => {
    if (!schedule || settings.data?.maintenanceMode) return
    const target = Date.parse(schedule)
    if (!Number.isFinite(target)) return
    let timeout = 0
    const refreshAtSchedule = () => {
      const remaining = target - Date.now()
      if (remaining <= 0) {
        void settings.refetch()
        return
      }
      timeout = window.setTimeout(refreshAtSchedule, Math.min(remaining, 2_147_000_000))
    }
    timeout = window.setTimeout(refreshAtSchedule, Math.min(Math.max(0, target - Date.now()), 2_147_000_000))
    return () => window.clearTimeout(timeout)
  }, [schedule, settings.data?.maintenanceMode, settings.refetch])
  if (settings.isLoading) return <main className="grid min-h-screen place-items-center bg-background px-5 text-center"><div><BookOpen size={27} className="mx-auto text-primary"/><p className="mt-4 font-display text-2xl">Hiệu Sách Văn Chương</p><p className="mt-2 text-sm text-muted">Đang chuẩn bị không gian đọc của bạn…</p></div></main>
  if (settings.data?.maintenanceMode) return <MaintenanceScreen settings={settings.data} onRetry={() => { void settings.refetch() }} isChecking={settings.isFetching}/>
  const scheduledTime = schedule ? Date.parse(schedule) : Number.NaN
  const showScheduleNotice = Number.isFinite(scheduledTime) && scheduledTime > Date.now() && dismissedSchedule !== schedule
  const dismissScheduleNotice = () => {
    if (!schedule) return
    try { window.sessionStorage.setItem('maintenance_notice_dismissed_at', schedule) } catch { /* The notice can still be dismissed for this render. */ }
    setDismissedSchedule(schedule)
  }
  const formattedSchedule = schedule && Number.isFinite(scheduledTime)
    ? `${new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(scheduledTime))} — ngày ${new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(scheduledTime))}`
    : ''
  return <>
    <AppRoutes/>
    {showScheduleNotice && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231b15]/40 p-4" role="presentation" onClick={dismissScheduleNotice}>
      <section role="dialog" aria-modal="true" aria-labelledby="maintenance-notice-title" className="w-full max-w-md rounded-2xl border border-[#d6c7b2] bg-[#faf6ee] p-6 text-[#231b15]" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#9a4608]">{settings.data?.storeName ?? 'Hiệu Sách Văn Chương'}</p><h2 id="maintenance-notice-title" className="mt-2 font-display text-2xl">Thông báo lịch bảo trì hệ thống</h2></div><button type="button" aria-label="Đóng thông báo" onClick={dismissScheduleNotice} className="grid size-9 shrink-0 place-items-center rounded-full border border-[#d6c7b2] text-[#5c4d3c] transition hover:border-[#9a4608] hover:text-[#9a4608]"><X size={17}/></button></div>
        <p className="mt-4 text-sm font-semibold text-[#9a4608]">{formattedSchedule}</p>
        <p className="mt-3 text-sm leading-6 text-[#5c4d3c]">Hiệu sách sẽ tạm dừng để bảo trì vào thời gian trên. Bạn vui lòng chủ động hoàn tất việc mua sắm trước giờ bảo trì.</p>
        <button type="button" onClick={dismissScheduleNotice} className="mt-5 min-h-10 rounded-xl bg-[#9a4608] px-5 text-sm font-semibold text-[#faf6ee] transition hover:bg-[#7c3605]">Tôi đã hiểu</button>
      </section>
    </div>}
  </>
}

export default function App() {
  return <AuthProvider><ScrollToTop/><AppContent/></AuthProvider>
}
