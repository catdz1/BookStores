import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, Building2, CreditCard, LoaderCircle, LockKeyhole, RotateCcw, Save, ShieldCheck, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAdminAuth } from '../features/auth/auth-context'
import { adminApi, apiErrorMessage } from '../lib/api'

type Settings = {
  general: { storeName: string; slogan: string; contactEmail: string; phone: string; address: string }
  payment: { codEnabled: boolean; vietQrEnabled: boolean; walletEnabled: boolean; shippingFeeVnd: number; freeShippingThresholdVnd: number }
  notifications: { autoOrderEmail: boolean; lowStockAlerts: boolean; lowStockThreshold: number; maintenanceMode: boolean; scheduledMaintenanceAt: string | null }
}
const DEFAULTS: Settings = {
  general: { storeName: 'Hiệu Sách Văn Chương', slogan: 'Mở trang sách, mở một thế giới.', contactEmail: 'hotro@hieusachvanchuong.vn', phone: '1900 6868', address: 'Hà Nội, Việt Nam' },
  payment: { codEnabled: true, vietQrEnabled: false, walletEnabled: false, shippingFeeVnd: 30_000, freeShippingThresholdVnd: 500_000 },
  notifications: { autoOrderEmail: true, lowStockAlerts: true, lowStockThreshold: 10, maintenanceMode: false, scheduledMaintenanceAt: null },
}
const sections = [{ value: 'general', label: 'Thông tin chung', icon: Building2 }, { value: 'payment', label: 'Thanh toán & Vận chuyển', icon: CreditCard }, { value: 'notifications', label: 'Thông báo & Email', icon: BellRing }, { value: 'security', label: 'Phân quyền & Bảo mật', icon: ShieldCheck }] as const
const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })

function toLocalDateTime(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function localDateTimeNow() {
  return toLocalDateTime(new Date().toISOString())
}

function normalizeSettings(value: Record<string, unknown> | undefined): Settings {
  const general = value?.general && typeof value.general === 'object' ? value.general as Partial<Settings['general']> : {}
  const payment = value?.payment && typeof value.payment === 'object' ? value.payment as Partial<Settings['payment']> : {}
  const notifications = value?.notifications && typeof value.notifications === 'object' ? value.notifications as Partial<Settings['notifications']> : {}
  const lowStockThreshold = typeof notifications.lowStockThreshold === 'number' && Number.isSafeInteger(notifications.lowStockThreshold) && notifications.lowStockThreshold >= 0 ? notifications.lowStockThreshold : DEFAULTS.notifications.lowStockThreshold
  const scheduledMaintenanceAt = typeof notifications.scheduledMaintenanceAt === 'string' && Number.isFinite(Date.parse(notifications.scheduledMaintenanceAt)) ? new Date(notifications.scheduledMaintenanceAt).toISOString() : null
  return { general: { ...DEFAULTS.general, ...general }, payment: { ...DEFAULTS.payment, ...payment }, notifications: { ...DEFAULTS.notifications, ...notifications, lowStockThreshold, scheduledMaintenanceAt } }
}

export function SettingsPage() {
  const [tab, setTab] = useState<typeof sections[number]['value']>('general'); const [settings, setSettings] = useState<Settings>(DEFAULTS); const [initialized, setInitialized] = useState(false); const [savedAt, setSavedAt] = useState('')
  const [lowStockThresholdDraft, setLowStockThresholdDraft] = useState(String(DEFAULTS.notifications.lowStockThreshold))
  const [scheduledMaintenanceDraft, setScheduledMaintenanceDraft] = useState('')
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['admin-settings'], queryFn: adminApi.settings }); const { user } = useAdminAuth()
  useEffect(() => { if (query.data && !initialized) { const normalized = normalizeSettings(query.data); setSettings(normalized); setLowStockThresholdDraft(String(normalized.notifications.lowStockThreshold)); setScheduledMaintenanceDraft(toLocalDateTime(normalized.notifications.scheduledMaintenanceAt)); setInitialized(true) } }, [query.data, initialized])
  const save = useMutation({ mutationFn: () => adminApi.saveSettings({ ...settings, notifications: { ...settings.notifications, lowStockThreshold: Number(lowStockThresholdDraft || 0), scheduledMaintenanceAt: settings.notifications.maintenanceMode || !scheduledMaintenanceDraft ? null : new Date(scheduledMaintenanceDraft).toISOString() } }), onSuccess: async (value) => { const normalized = normalizeSettings(value); setSettings(normalized); setLowStockThresholdDraft(String(normalized.notifications.lowStockThreshold)); setScheduledMaintenanceDraft(toLocalDateTime(normalized.notifications.scheduledMaintenanceAt)); queryClient.setQueryData(['admin-settings'], value); setSavedAt(new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short' }).format(new Date())); await Promise.all([queryClient.invalidateQueries({ queryKey: ['admin-settings'] }), queryClient.invalidateQueries({ queryKey: ['admin-books'] }), queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })]) } })
  useEffect(() => {
    const remoteNotifications = normalizeSettings(query.data).notifications
    const scheduledAt = remoteNotifications.scheduledMaintenanceAt
    if (!scheduledAt || remoteNotifications.maintenanceMode) return
    let refreshed = false
    const timer = window.setInterval(() => {
      if (!refreshed && Date.now() >= Date.parse(scheduledAt)) {
        refreshed = true
        window.clearInterval(timer)
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
          queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
        ])
      }
    }, 2_000)
    return () => window.clearInterval(timer)
  }, [query.data, queryClient])
  useEffect(() => {
    if (!query.data || settings.notifications.maintenanceMode) return
    const remoteNotifications = normalizeSettings(query.data).notifications
    if (remoteNotifications.maintenanceMode && settings.notifications.scheduledMaintenanceAt) {
      setSettings((old) => ({ ...old, notifications: { ...old.notifications, maintenanceMode: true, scheduledMaintenanceAt: null } }))
      setScheduledMaintenanceDraft('')
    }
  }, [query.data, settings.notifications.maintenanceMode, settings.notifications.scheduledMaintenanceAt])
  const setGeneral = (key: keyof Settings['general'], value: string) => setSettings((old) => ({ ...old, general: { ...old.general, [key]: value } }))
  const setPayment = (key: keyof Settings['payment'], value: boolean | number) => setSettings((old) => ({ ...old, payment: { ...old.payment, [key]: value } }))
  const setNotifications = (key: keyof Settings['notifications'], value: boolean | number | string | null) => setSettings((old) => ({ ...old, notifications: { ...old.notifications, [key]: value } }))
  const setMaintenanceMode = (value: boolean) => {
    setSettings((old) => ({ ...old, notifications: { ...old.notifications, maintenanceMode: value, ...(value ? { scheduledMaintenanceAt: null } : {}) } }))
    if (value) setScheduledMaintenanceDraft('')
  }
  return <div>
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-amber">Thiết lập vận hành</p><h1 className="mt-2 font-display text-3xl font-semibold">Cài đặt hệ thống</h1><p className="mt-2 text-sm text-muted">Quản lý thông tin hiệu sách, thanh toán và quy tắc vận hành.</p></div><div className="flex items-center gap-2"><button onClick={() => { if (window.confirm('Khôi phục cài đặt mặc định? Các thay đổi chưa lưu trong biểu mẫu sẽ bị thay thế.')) { setSettings(DEFAULTS); setLowStockThresholdDraft(String(DEFAULTS.notifications.lowStockThreshold)); setScheduledMaintenanceDraft(''); setSavedAt('') } }} className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-border bg-white px-3.5 text-xs font-semibold hover:border-amber hover:text-amber"><RotateCcw size={14}/>Khôi phục mặc định</button><button disabled={save.isPending || query.isLoading} onClick={() => save.mutate()} className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-amber px-4 text-xs font-semibold text-white hover:bg-amber-hover disabled:opacity-50"><Save size={14}/>{save.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div></header>
    <div className="grid items-start gap-5 xl:grid-cols-[240px_minmax(0,1fr)]"><nav aria-label="Nhóm cài đặt" className="rounded-[8px] border border-border bg-white p-2">{sections.map(({ value, label, icon: Icon }) => <button key={value} onClick={() => setTab(value)} className={`flex min-h-11 w-full items-center gap-2.5 rounded-[7px] px-3 text-left text-xs font-medium transition ${tab === value ? 'bg-[#faf2ee] text-amber' : 'text-muted hover:bg-paper hover:text-ink'}`}><Icon size={16}/>{label}</button>)}</nav>
      <main className="min-w-0 space-y-4">{query.isLoading && <div className="grid min-h-40 place-items-center text-amber"><LoaderCircle className="animate-spin"/></div>}{query.isError && <p role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-4 text-sm text-red-700">{apiErrorMessage(query.error)}</p>}{save.isError && <p role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-4 text-sm text-red-700">{apiErrorMessage(save.error)}</p>}
        {!query.isLoading && !query.isError && tab === 'general' && <Card title="Thông tin Hiệu sách" description="Thông tin thương hiệu được lưu trên bảng SystemSetting." icon={<Building2 size={18}/>}>{([['storeName', 'Tên cửa hàng'], ['slogan', 'Slogan'], ['contactEmail', 'Email liên hệ'], ['phone', 'Số điện thoại'], ['address', 'Địa chỉ cửa hàng chính']] as Array<[keyof Settings['general'], string]>).map(([key, label]) => <label key={key} className="mb-4 block text-[11px] font-semibold">{label}<input value={settings.general[key]} onChange={(event) => setGeneral(key, event.target.value)} className="mt-1.5 block h-10 w-full rounded-[8px] border border-border px-3 text-xs font-normal outline-none focus:border-amber"/></label>)}</Card>}
        {!query.isLoading && !query.isError && tab === 'payment' && <><Card title="Phương thức thanh toán" description="Lựa chọn bật/tắt được lưu thật vào cài đặt cửa hàng. Hiện API checkout chỉ xử lý COD và PayOS." icon={<CreditCard size={18}/>}><Toggle label="Thanh toán khi nhận hàng (COD)" description="Cho phép đơn thanh toán khi nhận sách." value={settings.payment.codEnabled} onChange={(value) => setPayment('codEnabled', value)}/><Toggle label="Chuyển khoản VietQR qua PayOS" description="Chỉ khả dụng khi tài khoản PayOS đã được cấu hình trong backend." value={settings.payment.vietQrEnabled} onChange={(value) => setPayment('vietQrEnabled', value)}/><Toggle label="Ví MoMo / VNPay" description="Phương thức này chưa được tích hợp tại trang thanh toán." value={settings.payment.walletEnabled} onChange={(value) => setPayment('walletEnabled', value)} disabled badge="Sắp ra mắt"/></Card><Card title="Vận chuyển" description="Phí giao hàng và điều kiện miễn phí được dùng cho báo giá và tạo đơn." icon={<Truck size={18}/>}><div className="grid gap-4 sm:grid-cols-2"><NumberField label="Phí vận chuyển tiêu chuẩn" value={settings.payment.shippingFeeVnd} onChange={(value) => setPayment('shippingFeeVnd', value)} suffix={currency.format(settings.payment.shippingFeeVnd)}/><NumberField label="Miễn phí vận chuyển cho đơn từ" value={settings.payment.freeShippingThresholdVnd} onChange={(value) => setPayment('freeShippingThresholdVnd', value)} suffix={currency.format(settings.payment.freeShippingThresholdVnd)}/></div></Card></>}
        {!query.isLoading && !query.isError && tab === 'notifications' && <Card title="Thông báo & vận hành" description="Các lựa chọn tự động hóa và cảnh báo của cửa hàng." icon={<BellRing size={18}/>}><Toggle label="Gửi email xác nhận đơn hàng tự động" description="Gửi thư khi khách hàng đặt hàng; cần cấu hình Resend trong backend." value={settings.notifications.autoOrderEmail} onChange={(value) => setNotifications('autoOrderEmail', value)}/><Toggle label="Cảnh báo sách sắp hết hàng" description="Theo dõi tồn kho thấp để bổ sung kịp thời." value={settings.notifications.lowStockAlerts} onChange={(value) => setNotifications('lowStockAlerts', value)}/><label className="block text-[11px] font-semibold">Ngưỡng cảnh báo tồn kho<div className="mt-1.5 flex h-10 items-center rounded-[8px] border border-border px-3 focus-within:border-[#9a4608] focus-within:ring-2 focus-within:ring-[#9a4608]/15"><input type="text" inputMode="numeric" value={lowStockThresholdDraft} onChange={(event) => setLowStockThresholdDraft(event.target.value.replace(/\D/g, ''))} className="min-w-0 flex-1 border-0 bg-transparent text-xs font-normal outline-none focus:outline-none focus:ring-0"/><span className="text-[10px] text-muted">cuốn</span></div></label><Toggle label="Chế độ bảo trì website" description="Lưu trạng thái bảo trì; cần storefront đọc cài đặt này để chặn khách truy cập." value={settings.notifications.maintenanceMode} onChange={setMaintenanceMode}/><div className="border-b border-border py-4 last:border-0"><label className="block text-xs font-semibold">Đặt lịch tự động bật bảo trì<input type="datetime-local" min={localDateTimeNow()} disabled={settings.notifications.maintenanceMode} value={scheduledMaintenanceDraft} onChange={(event) => { const value = event.target.value; setScheduledMaintenanceDraft(value); setNotifications('scheduledMaintenanceAt', value ? new Date(value).toISOString() : null) }} className="mt-2 block h-10 w-full max-w-sm rounded-[8px] border border-[#d6c7b2] bg-[#faf6ee] px-3 text-xs font-normal outline-none focus:border-[#9a4608] disabled:cursor-not-allowed disabled:opacity-60"/></label><div className="mt-2 flex min-h-6 items-center gap-3">{scheduledMaintenanceDraft && <button type="button" onClick={() => { setScheduledMaintenanceDraft(''); setNotifications('scheduledMaintenanceAt', null) }} className="text-[10px] font-semibold text-[#9a4608] hover:underline">Xóa lịch</button>}{settings.notifications.maintenanceMode && <span className="text-[10px] text-muted">Lịch hẹn được xóa khi bật bảo trì thủ công.</span>}</div></div></Card>}
        {!query.isLoading && !query.isError && tab === 'security' && <><Card title="Tài khoản quản trị" description="Tài khoản hiện tại đang được bảo vệ bằng phiên HttpOnly và quyền ADMIN." icon={<ShieldCheck size={18}/> }><div className="flex items-center gap-3 rounded-[8px] bg-[#faf2ee] p-4"><span className="grid size-10 place-items-center rounded-full bg-white font-display font-semibold text-amber">{user?.fullName.slice(0, 1) || 'A'}</span><div><p className="text-sm font-semibold">{user?.fullName}</p><p className="mt-1 text-xs text-muted">{user?.email} · Quản trị viên</p></div><span className="ml-auto rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">Đang hoạt động</span></div></Card><PasswordCard/></>}
        {savedAt && <p role="status" className="text-right text-[10px] text-emerald-700">Đã lưu cài đặt lúc {savedAt}.</p>}
      </main>
    </div>
  </div>
}

function PasswordCard() {
  const [current, setCurrent] = useState(''); const [next, setNext] = useState(''); const [confirm, setConfirm] = useState(''); const [success, setSuccess] = useState(false)
  const mutation = useMutation({ mutationFn: () => adminApi.changeAdminPassword({ currentPassword: current, newPassword: next }), onSuccess: () => { setCurrent(''); setNext(''); setConfirm(''); setSuccess(true) } })
  const mismatch = Boolean(confirm && next !== confirm)
  return <Card title="Đổi mật khẩu quản trị" description="Mật khẩu mới tối thiểu 10 ký tự và được băm bằng bcrypt trước khi lưu." icon={<LockKeyhole size={18}/>}><form onSubmit={(event) => { event.preventDefault(); setSuccess(false); mutation.mutate() }} className="max-w-xl space-y-3"><PasswordInput label="Mật khẩu hiện tại" value={current} onChange={setCurrent}/><PasswordInput label="Mật khẩu mới" value={next} onChange={setNext} minLength={10}/><PasswordInput label="Xác nhận mật khẩu mới" value={confirm} onChange={setConfirm} minLength={10}/>{mismatch && <p className="text-[11px] text-red-700">Mật khẩu xác nhận chưa khớp.</p>}{mutation.isError && <p role="alert" className="text-[11px] text-red-700">{apiErrorMessage(mutation.error)}</p>}{success && <p role="status" className="text-[11px] text-emerald-700">Đã đổi mật khẩu quản trị.</p>}<button disabled={mutation.isPending || !current || next.length < 10 || mismatch} className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-amber px-4 text-xs font-semibold text-white hover:bg-amber-hover disabled:opacity-50">{mutation.isPending ? <LoaderCircle size={14} className="animate-spin"/> : <LockKeyhole size={14}/>}Cập nhật mật khẩu</button></form></Card>
}

function PasswordInput({ label, value, onChange, minLength = 1 }: { label: string; value: string; onChange: (value: string) => void; minLength?: number }) { return <label className="block text-[11px] font-semibold">{label}<input required type="password" autoComplete="current-password" minLength={minLength} maxLength={64} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 block h-10 w-full rounded-[8px] border border-border px-3 text-xs font-normal outline-none focus:border-amber"/></label> }
function NumberField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (value: number) => void; suffix: string }) { return <label className="block text-[11px] font-semibold">{label}<div className="mt-1.5 flex h-10 items-center rounded-[8px] border border-border px-3 focus-within:border-amber"><input type="number" min={0} step={1000} value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} className="min-w-0 flex-1 bg-transparent text-xs font-normal outline-none"/><span className="text-[10px] text-muted">{suffix}</span></div></label> }
function Toggle({ label, description, value, onChange, disabled = false, badge }: { label: string; description: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; badge?: string }) { const checked = value && !disabled; return <div className="flex items-center justify-between gap-4 border-b border-border py-4 last:border-0"><div><p className="flex flex-wrap items-center gap-2 text-xs font-semibold">{label}{badge && <span className="rounded-full bg-[#f3ece0] px-2 py-0.5 text-[9px] font-semibold text-muted">{badge}</span>}</p><p className="mt-1 text-[10px] leading-4 text-muted">{description}</p></div><button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!value)} className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${checked ? 'bg-amber' : 'bg-stone-300'}`}><span className={`absolute top-0.5 size-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}/></button></div> }
function Card({ title, description, icon, children }: { title: string; description: string; icon: React.ReactNode; children: React.ReactNode }) { return <section className="rounded-[8px] border border-border bg-white p-5 md:p-6"><div className="mb-5 flex items-start gap-3 border-b border-border pb-4"><span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-[#faf2ee] text-amber">{icon}</span><div><h2 className="font-display text-xl font-semibold">{title}</h2><p className="mt-1 text-[11px] leading-5 text-muted">{description}</p></div></div>{children}</section> }
