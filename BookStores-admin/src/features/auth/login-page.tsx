import { zodResolver } from '@hookform/resolvers/zod'
import { BookOpen, Eye, EyeOff, Feather, KeyRound, LoaderCircle, Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { apiErrorMessage, authApi } from '../../lib/api'

const loginSchema = z.object({ email: z.string().trim().email('Vui lòng nhập email hợp lệ.'), password: z.string().min(1, 'Vui lòng nhập mật khẩu.') })
type LoginValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const submit = handleSubmit(async (values) => {
    setNotice('')
    try {
      const user = await authApi.login(values)
      if (user.role !== 'ADMIN') {
        try { await authApi.logout() } catch { /* continue showing the role error even if the logout request cannot reach the API */ } finally { queryClient.setQueryData(['admin-auth'], null) }
        setNotice('Tài khoản không có quyền truy cập hệ thống quản trị')
        return
      }
      window.sessionStorage.setItem('admin_tab_session', 'active')
      queryClient.setQueryData(['admin-auth'], user)
      navigate(typeof location.state?.from === 'string' ? location.state.from : '/', { replace: true })
    } catch (error) {
      setNotice(apiErrorMessage(error))
    }
  })

  return <main className="grid min-h-screen bg-paper p-4 md:p-8 lg:grid-cols-[1.05fr_.95fr] lg:p-10">
    <section className="relative hidden min-h-[680px] overflow-hidden rounded-[8px] border border-border bg-[#f3e8df] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(180,83,9,.12),transparent_40%),linear-gradient(145deg,rgba(255,255,255,.75),rgba(250,242,238,.7))]" aria-hidden="true"/>
      <div className="relative flex items-center gap-3"><span className="grid size-12 place-items-center rounded-[8px] bg-white text-amber"><BookOpen size={22}/></span><div><p className="font-display text-xl font-semibold">Hiệu Sách Văn Chương</p><p className="text-xs tracking-[.14em] text-muted">KHÔNG GIAN QUẢN TRỊ</p></div></div>
      <div className="relative max-w-xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#d9c6b9] bg-white/70 px-3 py-1.5 text-xs font-medium text-amber"><Feather size={14}/> Dành riêng cho ban quản trị</span>
        <h1 className="mt-6 text-5xl font-semibold leading-[1.12] tracking-[-.035em] xl:text-6xl">Chăm chút từng trang sách, vun bồi mỗi độc giả.</h1>
        <p className="mt-5 max-w-lg text-sm leading-7 text-muted">Một không gian vận hành tĩnh tại, nơi những câu chuyện đẹp được chọn lựa, sắp xếp và gửi đến đúng người đọc.</p>
      </div>
      <div className="relative flex items-center gap-3 border-t border-[#ddcfc7] pt-5 text-sm text-muted"><ShieldCheck size={18} className="text-amber"/>Phiên làm việc được bảo vệ bằng xác thực quản trị.</div>
      <div className="absolute -bottom-16 -right-10 size-72 rounded-full border border-white/60" aria-hidden="true"/><div className="absolute -bottom-2 right-14 size-48 rounded-full border border-[#e2cfc2]" aria-hidden="true"/>
    </section>

    <section className="flex min-h-[calc(100vh-2rem)] items-center justify-center px-2 py-8 md:min-h-[calc(100vh-4rem)] lg:px-10 xl:px-16">
      <div className="w-full max-w-[440px] rounded-[8px] border border-border bg-white p-7 md:p-10">
        <div className="mb-8 flex items-center gap-3 lg:hidden"><span className="grid size-11 place-items-center rounded-[8px] bg-[#faf2ee] text-amber"><BookOpen size={20}/></span><div><p className="font-display text-lg font-semibold">Hiệu Sách Văn Chương</p><p className="text-xs text-muted">Cổng quản trị</p></div></div>
        <div className="mb-8"><p className="text-xs font-semibold uppercase tracking-[.18em] text-amber">Ban quản trị</p><h2 className="mt-2 text-3xl font-semibold">Chào mừng trở lại</h2><p className="mt-2 text-sm leading-6 text-muted">Đăng nhập bằng tài khoản quản trị để tiếp tục công việc.</p></div>
        <form onSubmit={(event) => void submit(event)} className="space-y-5" noValidate>
          <div><label htmlFor="email" className="mb-2 block text-sm font-medium">Email quản trị</label><div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={17}/><input id="email" type="email" autoComplete="username" placeholder="admin@example.com" {...register('email')} className="h-12 w-full rounded-[8px] border border-border bg-white pl-11 pr-3 text-sm outline-none transition focus:border-amber focus:ring-2 focus:ring-amber/15" aria-invalid={Boolean(errors.email)}/></div>{errors.email && <p className="mt-1.5 text-xs text-red-700">{errors.email.message}</p>}</div>
          <div><label htmlFor="password" className="mb-2 block text-sm font-medium">Mật khẩu</label><div className="relative"><KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={17}/><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu" {...register('password')} className="h-12 w-full rounded-[8px] border border-border bg-white pl-11 pr-12 text-sm outline-none transition focus:border-amber focus:ring-2 focus:ring-amber/15" aria-invalid={Boolean(errors.password)}/><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-[8px] text-muted hover:bg-paper hover:text-ink" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>{errors.password && <p className="mt-1.5 text-xs text-red-700">{errors.password.message}</p>}</div>
          {notice && <p role="alert" className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{notice}</p>}
          <button disabled={isSubmitting} type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-[8px] bg-amber px-4 text-sm font-semibold text-white transition hover:bg-amber-hover disabled:cursor-not-allowed disabled:opacity-70">{isSubmitting ? <><LoaderCircle size={17} className="animate-spin"/>Đang xác thực...</> : 'Đăng nhập quản trị'}</button>
        </form>
        <p className="mt-7 border-t border-border pt-5 text-center text-xs leading-5 text-muted">Chỉ tài khoản được cấp quyền quản trị mới có thể truy cập hệ thống.</p>
      </div>
    </section>
  </main>
}
