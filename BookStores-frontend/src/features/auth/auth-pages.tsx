import { GoogleLogin } from '@react-oauth/google'
import axios from 'axios'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, BookOpen, Check, Eye, EyeOff, Heart, Mail, PackageCheck } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '../../components/ui/button'
import { Field } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import { Notice } from '../../components/ui/notice'
import { authApi } from '../api'
import { useAuth } from './auth-context'
import { getApiErrorMessage } from '../../lib/api-client'

const phonePattern = /^[+0-9\s().-]+$/
const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Nhập email hoặc số điện thoại.').max(254).refine((value) => z.string().email().safeParse(value).success || (phonePattern.test(value) && value.replace(/\D/g, '').length >= 8 && value.replace(/\D/g, '').length <= 15), 'Nhập email hoặc số điện thoại hợp lệ.'),
  password: z.string().min(1, 'Nhập mật khẩu.'),
})
const registerSchema = z.object({ fullName: z.string().trim().min(2, 'Tên cần có ít nhất 2 ký tự.'), email: z.string().trim().email('Nhập email hợp lệ.'), password: z.string().min(12, 'Mật khẩu cần tối thiểu 12 ký tự.'), confirmPassword: z.string() }).refine((data) => data.password === data.confirmPassword, { message: 'Mật khẩu xác nhận chưa khớp.', path: ['confirmPassword'] })
const forgotSchema = z.object({ email: z.string().email('Nhập email hợp lệ.') })
const resetSchema = z.object({ password: z.string().min(12, 'Mật khẩu cần tối thiểu 12 ký tự.'), confirmPassword: z.string() }).refine((data) => data.password === data.confirmPassword, { message: 'Mật khẩu xác nhận chưa khớp.', path: ['confirmPassword'] })

type AuthTab = 'login' | 'register'

function googleClaimFromError(error: unknown) {
  if (!axios.isAxiosError<{ code?: string; claimToken?: string }>(error)) return null
  const data = error.response?.data
  return data?.code === 'UNVERIFIED_EMAIL_ACCOUNT_EXISTS' && typeof data.claimToken === 'string' ? data.claimToken : null
}

function isGooglePasswordSetupError(error: unknown) {
  return axios.isAxiosError<{ code?: string }>(error) && error.response?.data?.code === 'GOOGLE_ACCOUNT_NEEDS_PASSWORD_SETUP'
}

function AuthShell({ title, subtitle, activeTab = 'login', children }: { title: string; subtitle: string; activeTab?: AuthTab; children: ReactNode }) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const location = useLocation()
  return <main className="mx-auto grid min-h-[calc(100vh-220px)] max-w-[1440px] items-stretch gap-4 px-4 py-6 sm:px-7 sm:py-10 md:grid-cols-2 md:gap-5 lg:gap-6 lg:px-10">
    <aside className="flex flex-col border border-[#d6c7b2] bg-subtle p-4 sm:p-6 lg:p-8 rounded-xl" aria-label="Không gian độc giả"><Link to="/" className="inline-flex min-h-10 w-fit items-center gap-2 font-display text-xl font-semibold tracking-tight"><BookOpen size={20} className="text-primary"/><span>Hiệu Sách <span className="text-primary">Văn Chương</span></span></Link>
      <div className="relative mt-4 min-h-[185px] overflow-hidden border border-[#d6c7b2] bg-[radial-gradient(ellipse_at_top_right,#e8cfbd,transparent_60%),linear-gradient(145deg,#e7dcc8,#e4cdbb)] sm:min-h-[245px] lg:mt-6 lg:min-h-[300px] rounded-xl"><div className="absolute inset-0 grid place-items-center" aria-hidden="true"><BookOpen size={38} className="text-primary/50"/></div><img src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=85" alt="Không gian đọc sách ấm áp với kệ sách gỗ" onLoad={() => setImageLoaded(true)} onError={() => setImageFailed(true)} className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${imageLoaded && !imageFailed ? 'opacity-100' : 'opacity-0'}`}/><div className="absolute inset-0 bg-gradient-to-t from-[#231b15]/35 to-transparent"/></div>
      <div className="mt-5 flex items-center gap-2"><span className="border border-[#b07d3b] bg-card px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.15em] text-primary rounded-xl">Không gian độc giả</span><span className="h-px flex-1 bg-[#d6c7b2]"/></div>
      <blockquote className="mt-4 font-display text-xl italic leading-relaxed text-foreground sm:text-2xl">“Mỗi cuốn sách là một giấc mơ bạn cầm trên tay”<footer className="mt-2 font-sans text-xs not-italic text-muted">— Neil Gaiman</footer></blockquote>
      <ul className="mt-5 grid gap-3 border-t border-[#d6c7b2] pt-5 text-xs"><Benefit icon={PackageCheck} label="Theo dõi đơn hàng dễ dàng"/><Benefit icon={Heart} label="Lưu tủ sách yêu thích"/><Benefit icon={Mail} label="Nhận thư văn chương hàng tuần"/></ul>
      <p className="mt-6 text-[10px] text-muted">Một cuốn sách hay có thể mở ra một thế giới mới.</p>
    </aside>

    <section className="flex items-center justify-center border border-border bg-card p-5 sm:p-8 lg:p-10 rounded-xl"><div className="w-full max-w-[480px]"><Link to="/" className="inline-flex min-h-9 items-center gap-2 text-xs text-muted transition-colors hover:text-primary"><ArrowLeft size={15}/>Về cửa hàng</Link>
      <nav aria-label="Chuyển đổi đăng nhập và đăng ký" className="mt-5 grid grid-cols-2 rounded-xl border border-border bg-subtle p-1"><Link to="/login" state={location.state} aria-current={activeTab === 'login' ? 'page' : undefined} className={`grid min-h-10 rounded-xl place-items-center text-sm transition-all ${activeTab === 'login' ? 'bg-card font-semibold text-primary shadow-sm' : 'text-muted hover:text-foreground'}`}>Đăng nhập</Link><Link to="/register" state={location.state} aria-current={activeTab === 'register' ? 'page' : undefined} className={`grid min-h-10 rounded-xl place-items-center text-sm transition-all ${activeTab === 'register' ? 'bg-card font-semibold text-primary shadow-sm' : 'text-muted hover:text-foreground'}`}>Đăng ký</Link></nav>
      <p className="mt-7 text-[10px] font-semibold uppercase tracking-[.2em] text-primary">Hiệu Sách Văn Chương</p><h1 className="mt-2 text-3xl leading-tight sm:text-4xl">{title}</h1><p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p><div className="mt-6">{children}</div>
    </div></section>
  </main>
}

function Benefit({ icon: Icon, label }: { icon: typeof PackageCheck; label: string }) {
  return <li className="flex min-h-9 items-center gap-2.5 text-foreground/85"><Icon size={17} className="shrink-0 text-primary" aria-hidden="true"/><span>{label}</span><Check size={13} className="ml-auto shrink-0 text-primary/70" aria-hidden="true"/></li>
}

function SocialAuth({ onGoogleSuccess, onGoogleError }: { onGoogleSuccess: (credential: string) => void; onGoogleError: () => void }) {
  const [facebookNotice, setFacebookNotice] = useState(false)
  const [googleWidth, setGoogleWidth] = useState(220)
  const googleButtonRef = useRef<HTMLDivElement>(null)
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  useEffect(() => {
    const element = googleButtonRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setGoogleWidth(Math.max(1, Math.round(entry.contentRect.width)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const socialButtonClass = 'flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#d6c7b2] bg-white text-sm font-medium text-[#2c221e] transition-colors hover:bg-[#faf6f0]'
  return <div className="mt-5"><div className="mb-3 flex items-center gap-3 text-[10px] text-muted"><span className="h-px flex-1 bg-border"/>Hoặc tiếp tục với<span className="h-px flex-1 bg-border"/></div><div className="grid grid-cols-2 gap-3"><div ref={googleButtonRef} className={`relative h-11 min-w-0 overflow-hidden rounded-xl ${googleClientId ? '' : 'border border-[#d6c7b2] bg-white'}`}>
    <div aria-hidden="true" className={`${socialButtonClass} pointer-events-none absolute inset-0`}><GoogleMark/>Google</div>
    {googleClientId ? <div className="absolute inset-0 z-10 flex h-full w-full items-center justify-center opacity-0"><GoogleLogin width={googleWidth} theme="outline" shape="rectangular" size="large" text="continue_with" containerProps={{ className: 'flex h-full w-full items-center justify-center' }} onSuccess={({ credential }) => { if (credential) onGoogleSuccess(credential) }} onError={onGoogleError}/></div> : <button type="button" disabled aria-label="Google OAuth chưa được cấu hình" className="absolute inset-0 h-full w-full cursor-not-allowed rounded-xl disabled:opacity-70"/>}
  </div><button type="button" onClick={() => setFacebookNotice(true)} className={socialButtonClass}><FacebookMark/>Facebook</button></div>{facebookNotice && <p role="status" className="mt-2 text-center text-xs text-primary">Tính năng đăng nhập qua Facebook sẽ sớm ra mắt.</p>}{!googleClientId && <p className="mt-2 text-center text-[10px] text-muted">Google OAuth khả dụng sau khi cấu hình VITE_GOOGLE_CLIENT_ID.</p>}</div>
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.77 7.18l7.73 6C44.4 37.98 46.98 31.95 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.2a23.9 23.9 0 0 0 0 21.58l7.98-6.2Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.45-4.88 2.3-8.17 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.2C6.51 42.62 14.62 48 24 48Z"/></svg>
}

function FacebookMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path fill="#fff" d="M13.55 20v-7.3H16l.37-2.85h-2.82V8.03c0-.83.23-1.4 1.41-1.4h1.5V4.08c-.26-.04-1.16-.11-2.2-.11-2.18 0-3.67 1.33-3.67 3.77v2.1H8.12v2.85h2.47V20h2.96Z"/></svg>
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { refresh } = useAuth()
  const [error, setError] = useState('')
  const [googleClaimToken, setGoogleClaimToken] = useState<string | null>(null)
  const [claimingGoogle, setClaimingGoogle] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const rememberKey = 'bookstores-remembered-identifier'
  const [rememberLogin, setRememberLogin] = useState(() => Boolean(localStorage.getItem(rememberKey)))
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { identifier: localStorage.getItem(rememberKey) ?? '', password: '' } })
  const target = (location.state as { from?: string } | null)?.from ?? '/'
  const submit = form.handleSubmit(async (values) => {
    setError('')
    try {
      await authApi.login({ email: values.identifier, password: values.password })
      if (rememberLogin) localStorage.setItem(rememberKey, values.identifier.trim())
      else localStorage.removeItem(rememberKey)
      await refresh()
      navigate(target, { replace: true })
    } catch (caught) { setError(getApiErrorMessage(caught, 'Không thể đăng nhập. Vui lòng thử lại.')) }
  })
  const googleSignIn = async (credential: string) => { setError(''); setGoogleClaimToken(null); try { await authApi.google(credential); await refresh(); navigate(target, { replace: true }) } catch (caught) { const claimToken = googleClaimFromError(caught); if (claimToken) setGoogleClaimToken(claimToken); setError(getApiErrorMessage(caught, 'Không thể đăng nhập bằng Google.')) } }
  return <AuthShell title="Chào mừng trở lại" subtitle="Đăng nhập để theo dõi đơn hàng và tiếp tục hành trình đọc của bạn." activeTab="login"><form onSubmit={submit} className="space-y-4" noValidate>{error && <Notice tone="error">{error}</Notice>}<Field label="Email hoặc Số điện thoại" htmlFor="login-identifier" error={form.formState.errors.identifier?.message}><Input id="login-identifier" type="text" autoComplete="username" inputMode="email" placeholder="email@example.com hoặc 090…" {...form.register('identifier')}/></Field><Field label="Mật khẩu" htmlFor="login-password" error={form.formState.errors.password?.message}><div className="relative"><Input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" className="pr-12" {...form.register('password')}/><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center text-muted hover:text-primary">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></Field><div className="flex flex-wrap items-center justify-between gap-2"><label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-muted"><input type="checkbox" checked={rememberLogin} onChange={(event) => setRememberLogin(event.target.checked)} className="size-4 accent-primary"/>Ghi nhớ đăng nhập</label><Link to="/forgot-password" className="inline-flex min-h-10 items-center text-xs font-semibold text-primary hover:text-primary-hover">Quên mật khẩu?</Link></div><p className="-mt-2 text-[10px] leading-4 text-muted">Tùy chọn này lưu email hoặc số điện thoại trên trình duyệt để lần sau nhập nhanh hơn.</p><Button type="submit" disabled={form.formState.isSubmitting} className="w-full min-h-12">{form.formState.isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}<ArrowRight size={16}/></Button></form>{googleClaimToken && <section className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4" aria-live="polite"><p className="text-sm font-semibold text-amber-950">Tài khoản này đã tồn tại nhưng email chưa được xác minh.</p><p className="mt-2 text-xs leading-5 text-amber-900">Nếu bạn tiếp tục bằng Google, mật khẩu hiện tại sẽ bị vô hiệu hóa và các phiên đăng nhập trước đó sẽ bị thu hồi.</p><div className="mt-3 flex flex-wrap gap-2"><Button type="button" disabled={claimingGoogle} onClick={async () => { setClaimingGoogle(true); setError(''); try { await authApi.claimGoogle(googleClaimToken); await refresh(); navigate(target, { replace: true }) } catch (caught) { setError(getApiErrorMessage(caught, 'Không thể liên kết tài khoản Google.')) } finally { setClaimingGoogle(false) } }}>{claimingGoogle ? 'Đang bảo vệ tài khoản...' : 'Tiếp tục và bảo vệ tài khoản'}</Button><Button type="button" variant="outline" disabled={claimingGoogle} onClick={() => setGoogleClaimToken(null)}>Hủy</Button></div></section>}<SocialAuth onGoogleSuccess={(credential) => void googleSignIn(credential)} onGoogleError={() => setError('Đăng nhập Google chưa thành công. Vui lòng thử lại.')}/><p className="mt-5 text-center text-xs text-muted">Chưa có tài khoản? <Link to="/register" state={location.state} className="font-semibold text-primary hover:underline">Đăng ký ngay</Link></p></AuthShell>
}

export function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { refresh } = useAuth()
  const [error, setError] = useState('')
  const [verificationEmailNotSent, setVerificationEmailNotSent] = useState(false)
  const [googlePasswordSetupRequired, setGooglePasswordSetupRequired] = useState(false)
  const [googleClaimToken, setGoogleClaimToken] = useState<string | null>(null)
  const [claimingGoogle, setClaimingGoogle] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const form = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema), defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' } })
  const submit = form.handleSubmit(async (values) => {
    setError('')
    setVerificationEmailNotSent(false)
    setGooglePasswordSetupRequired(false)
    try { const { confirmPassword, ...payload } = values; void confirmPassword; const result = await authApi.register(payload); await refresh(); if (!result.verificationEmailSent) { setVerificationEmailNotSent(true); return } navigate('/', { replace: true }) }
    catch (caught) {
      const needsGoogleSetup = isGooglePasswordSetupError(caught)
      setGooglePasswordSetupRequired(needsGoogleSetup)
      setError(needsGoogleSetup ? 'Email này đã được tạo bằng Google. Hãy đăng nhập bằng Google, sau đó thiết lập mật khẩu trong trang Tài khoản.' : getApiErrorMessage(caught, 'Không thể tạo tài khoản.'))
    }
  })
  const googleSignIn = async (credential: string) => { setError(''); setGoogleClaimToken(null); try { await authApi.google(credential); await refresh(); navigate('/', { replace: true }) } catch (caught) { const claimToken = googleClaimFromError(caught); if (claimToken) setGoogleClaimToken(claimToken); setError(getApiErrorMessage(caught, 'Không thể đăng nhập bằng Google.')) } }
  return <AuthShell title="Mở tài khoản độc giả" subtitle="Theo dõi đơn hàng, lưu những cuốn muốn đọc và nhận gợi ý từ hiệu sách." activeTab="register">{verificationEmailNotSent && <section role="status" aria-live="polite" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4"><p className="text-sm font-semibold text-amber-950">Tài khoản đã được tạo nhưng email xác minh chưa gửi được.</p><p className="mt-1 text-xs leading-5 text-amber-900">Vào Tài khoản để gửi lại email xác minh. Nếu đang chạy production, quản trị viên cần kiểm tra cấu hình SMTP.</p><Link to="/account?tab=profile" className="mt-3 inline-flex min-h-10 items-center font-semibold text-amber-950 underline underline-offset-2">Mở trang Tài khoản</Link></section>}<form onSubmit={submit} className="space-y-3.5" noValidate>{error && <Notice tone="error">{error}</Notice>}<Field label="Họ và tên" htmlFor="register-name" error={form.formState.errors.fullName?.message}><Input id="register-name" autoComplete="name" placeholder="Tên của bạn" {...form.register('fullName')}/></Field><Field label="Email" htmlFor="register-email" error={form.formState.errors.email?.message}><Input id="register-email" type="email" autoComplete="email" placeholder="email@example.com" {...form.register('email')}/></Field><Field label="Mật khẩu" htmlFor="register-password" hint="Tối thiểu 12 ký tự." error={form.formState.errors.password?.message}><PasswordInput id="register-password" show={showPassword} onToggle={() => setShowPassword((value) => !value)} autoComplete="new-password" {...form.register('password')}/></Field><Field label="Xác nhận mật khẩu" htmlFor="register-confirm" error={form.formState.errors.confirmPassword?.message}><PasswordInput id="register-confirm" show={showConfirmPassword} onToggle={() => setShowConfirmPassword((value) => !value)} autoComplete="new-password" {...form.register('confirmPassword')}/></Field><Button type="submit" disabled={form.formState.isSubmitting} className="w-full min-h-12">{form.formState.isSubmitting ? 'Đang tạo tài khoản…' : 'Đăng ký'}<ArrowRight size={16}/></Button><p className="text-[10px] leading-4 text-muted">Khi đăng ký, bạn đồng ý nhận email cần thiết liên quan đến tài khoản và đơn hàng.</p></form>{googlePasswordSetupRequired && <div className="mt-3"><Button type="button" variant="outline" className="w-full" onClick={() => navigate('/login', { state: location.state })}>Đăng nhập bằng Google</Button></div>}{googleClaimToken && <section className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4" aria-live="polite"><p className="text-sm font-semibold text-amber-950">Tài khoản này đã tồn tại nhưng email chưa được xác minh.</p><p className="mt-2 text-xs leading-5 text-amber-900">Nếu tiếp tục bằng Google, mật khẩu hiện tại sẽ bị vô hiệu hóa và các phiên trước sẽ bị thu hồi.</p><div className="mt-3 flex flex-wrap gap-2"><Button type="button" disabled={claimingGoogle} onClick={async () => { setClaimingGoogle(true); setError(''); try { await authApi.claimGoogle(googleClaimToken); await refresh(); navigate('/', { replace: true }) } catch (caught) { setError(getApiErrorMessage(caught, 'Không thể liên kết tài khoản Google.')) } finally { setClaimingGoogle(false) } }}>{claimingGoogle ? 'Đang bảo vệ tài khoản...' : 'Tiếp tục và bảo vệ tài khoản'}</Button><Button type="button" variant="outline" disabled={claimingGoogle} onClick={() => setGoogleClaimToken(null)}>Hủy</Button></div></section>}<SocialAuth onGoogleSuccess={(credential) => void googleSignIn(credential)} onGoogleError={() => setError('Đăng nhập Google chưa thành công. Vui lòng thử lại.')}/><p className="mt-5 text-center text-xs text-muted">Đã có tài khoản? <Link to="/login" state={location.state} className="font-semibold text-primary hover:underline">Đăng nhập</Link></p></AuthShell>
}

function PasswordInput({ id, show, onToggle, autoComplete, ...props }: ComponentProps<typeof Input> & { id: string; show: boolean; onToggle: () => void; autoComplete: string }) {
  return <div className="relative"><Input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} className="pr-12" {...props}/><button type="button" onClick={onToggle} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={show} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center text-muted hover:text-primary">{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const form = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } })
  const submit = form.handleSubmit(async ({ email }) => { setError(''); try { await authApi.forgotPassword(email); setSent(true) } catch (caught) { setError(getApiErrorMessage(caught)) } })
  return <AuthShell title="Khôi phục quyền truy cập" subtitle="Nhập email đã dùng để đăng ký, chúng mình sẽ gửi liên kết đặt lại mật khẩu.">{sent ? <Notice tone="success">Nếu email tồn tại, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.</Notice> : <>{error && <Notice tone="error">{error}</Notice>}<form onSubmit={submit} className="mt-5 space-y-4"><Field label="Email" htmlFor="forgot-email" error={form.formState.errors.email?.message}><Input id="forgot-email" type="email" autoComplete="email" {...form.register('email')}/></Field><Button className="w-full" disabled={form.formState.isSubmitting}>Gửi hướng dẫn<ArrowRight size={16}/></Button></form></>}<Link to="/login" className="mt-6 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={15}/>Quay lại đăng nhập</Link></AuthShell>
}

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const token = new URLSearchParams(window.location.search).get('token') ?? ''
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const form = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: '', confirmPassword: '' } })
  const submit = form.handleSubmit(async ({ password }) => { setError(''); try { await authApi.resetPassword(token, password); setMessage('Mật khẩu đã được cập nhật.'); window.setTimeout(() => navigate('/login', { replace: true }), 1200) } catch (caught) { setError(getApiErrorMessage(caught, 'Liên kết đã hết hạn hoặc không hợp lệ.')) } })
  return <AuthShell title="Tạo mật khẩu mới" subtitle="Chọn mật khẩu mạnh, tối thiểu 12 ký tự.">{message && <Notice tone="success">{message}</Notice>}{error && <Notice tone="error">{error}</Notice>}<form onSubmit={submit} className="mt-5 space-y-4"><Field label="Mật khẩu mới" htmlFor="reset-password" error={form.formState.errors.password?.message}><Input id="reset-password" type="password" autoComplete="new-password" {...form.register('password')}/></Field><Field label="Xác nhận mật khẩu" htmlFor="reset-confirm" error={form.formState.errors.confirmPassword?.message}><Input id="reset-confirm" type="password" autoComplete="new-password" {...form.register('confirmPassword')}/></Field><Button className="w-full" disabled={form.formState.isSubmitting || !token}>Cập nhật mật khẩu<ArrowRight size={16}/></Button></form></AuthShell>
}
