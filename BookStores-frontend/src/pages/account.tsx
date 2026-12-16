import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, Check, ClipboardList, Copy, Eye, EyeOff, Heart, MapPin, PackageCheck, Plus, Trash2, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { addressApi, authApi, orderApi, wishlistApi } from '../features/api'
import { getApiErrorMessage } from '../lib/api-client'
import { money, type Order } from '../types'
import { BookCover } from '../components/ui/book-cover'
import { Button } from '../components/ui/button'
import { Field } from '../components/ui/field'
import { Input } from '../components/ui/input'
import { Notice } from '../components/ui/notice'
import { BookCard } from '../components/catalog/book-card'
import { GhnAddressFields } from '../components/shipping/ghn-address-fields'

const addressSchema = z.object({ label: z.string().trim().min(1, 'Nhập tên gợi nhớ.'), recipient: z.string().trim().min(2, 'Nhập người nhận.'), phone: z.string().trim().min(8, 'Nhập số điện thoại.'), province: z.string().trim().min(1, 'Nhập tỉnh/thành.'), provinceId: z.number().int().positive('Chọn tỉnh/thành từ danh sách GHN.'), district: z.string().trim().min(1, 'Nhập quận/huyện.'), districtId: z.number().int().positive('Chọn quận/huyện từ danh sách GHN.'), ward: z.string().trim().min(1, 'Nhập phường/xã.'), wardCode: z.string().trim().min(1, 'Chọn phường/xã từ danh sách GHN.'), street: z.string().trim().min(3, 'Nhập số nhà và đường.'), isDefault: z.boolean().optional() })
const profileSchema = z.object({ fullName: z.string().trim().min(2, 'Nhập họ tên.'), phone: z.string().trim().optional() })
const changePasswordFormSchema = z.object({
  currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại.').max(128),
  newPassword: z.string().min(8, 'Mật khẩu mới cần tối thiểu 8 ký tự.').max(128),
  confirmPassword: z.string().min(1, 'Nhập xác nhận mật khẩu mới.').max(128),
}).superRefine((values, context) => {
  if (values.currentPassword === values.newPassword) context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Mật khẩu mới phải khác mật khẩu hiện tại.' })
  if (values.newPassword !== values.confirmPassword) context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Xác nhận mật khẩu chưa khớp.' })
})
type AddressValues = z.infer<typeof addressSchema>
type ChangePasswordValues = z.infer<typeof changePasswordFormSchema>
type PasswordFieldName = keyof ChangePasswordValues
const setPasswordFormSchema = z.object({
  password: z.string().min(12, 'Mật khẩu cần tối thiểu 12 ký tự.').max(128),
  confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu.'),
}).refine((values) => values.password === values.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu xác nhận chưa khớp.' })
type SetPasswordValues = z.infer<typeof setPasswordFormSchema>

function orderStatusText(status: string) { return ({ PENDING_PAYMENT: 'Chờ thanh toán', PLACED: 'Đã tiếp nhận', PROCESSING: 'Đang chuẩn bị', SHIPPED: 'Đang giao', DELIVERED: 'Đã giao', CANCELLED: 'Đã hủy' } as Record<string, string>)[status] ?? status }
function paymentText(status: string) { return ({ UNPAID: 'Chưa thanh toán', PAID: 'Đã thanh toán', FAILED: 'Thanh toán thất bại', REFUNDED: 'Đã hoàn tiền' } as Record<string, string>)[status] ?? status }
function statusStyle(status: string) { return status === 'DELIVERED' ? 'rounded-lg bg-emerald-50 text-emerald-800' : status === 'CANCELLED' ? 'rounded-lg bg-red-50 text-red-700' : 'rounded-lg bg-[#f5eadf] text-primary' }

const accountTabs = [
  { id: 'profile', label: 'Thông tin tài khoản', icon: UserRound },
  { id: 'orders', label: 'Đơn hàng của tôi', icon: ClipboardList },
  { id: 'wishlist', label: 'Sách yêu thích', icon: Heart },
  { id: 'addresses', label: 'Địa chỉ giao hàng', icon: MapPin },
] as const
type AccountTab = typeof accountTabs[number]['id']

export function AccountPage() {
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const requestedTab = params.get('tab')
  const activeTab: AccountTab = accountTabs.some((tab) => tab.id === requestedTab) ? requestedTab as AccountTab : 'profile'
  const account = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me })
  const orders = useQuery({ queryKey: ['orders'], queryFn: orderApi.list, enabled: activeTab === 'orders' })
  const wishlist = useQuery({ queryKey: ['wishlist'], queryFn: wishlistApi.list, enabled: activeTab === 'wishlist' })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileSaved, setProfileSaved] = useState(false)
  const [editingAddress, setEditingAddress] = useState<string | null>(null)
  const profile = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: { fullName: '', phone: '' } })
  const fullNameRegistration = profile.register('fullName')
  const phoneRegistration = profile.register('phone')
  const emptyAddress: AddressValues = { label: 'Nhà riêng', recipient: '', phone: '', province: '', provinceId: 0, district: '', districtId: 0, ward: '', wardCode: '', street: '', isDefault: false }
  const address = useForm<AddressValues>({ resolver: zodResolver(addressSchema), defaultValues: emptyAddress })
  useEffect(() => { if (account.data) profile.reset({ fullName: account.data.fullName, phone: account.data.phone ?? '' }) }, [account.data, profile])
  useEffect(() => {
    if (!profileSaved) return
    const timeout = window.setTimeout(() => setProfileSaved(false), 3500)
    return () => window.clearTimeout(timeout)
  }, [profileSaved])

  const updateProfile = useMutation({ mutationFn: addressApi.updateProfile, onSuccess: async () => { setProfileError(''); setProfileSaved(true); setError(''); await client.invalidateQueries({ queryKey: ['auth', 'me'] }) }, onError: (caught) => { setProfileSaved(false); setProfileError(getApiErrorMessage(caught, 'Không thể cập nhật thông tin tài khoản. Vui lòng thử lại.')) } })
  const [verificationMessage, setVerificationMessage] = useState('')
  const [verificationError, setVerificationError] = useState('')
  const resendVerification = useMutation({ mutationFn: authApi.resendVerification, onSuccess: () => { setVerificationError(''); setVerificationMessage('Đã gửi liên kết xác minh đến email của bạn.') }, onError: (caught) => { setVerificationMessage(''); setVerificationError(getApiErrorMessage(caught, 'Không thể gửi email xác minh. Vui lòng thử lại.')) } })
  const addAddress = useMutation({ mutationFn: addressApi.create, onSuccess: async () => { address.reset(emptyAddress); setNotice('Địa chỉ đã được lưu.'); setError(''); await client.invalidateQueries({ queryKey: ['auth', 'me'] }) }, onError: (caught) => setError(getApiErrorMessage(caught)) })
  const updateAddress = useMutation({ mutationFn: ({ id, values }: { id: string; values: AddressValues }) => addressApi.update(id, values), onSuccess: async () => { setEditingAddress(null); address.reset(emptyAddress); setNotice('Địa chỉ đã được cập nhật.'); setError(''); await client.invalidateQueries({ queryKey: ['auth', 'me'] }) }, onError: (caught) => setError(getApiErrorMessage(caught)) })
  const removeAddress = useMutation({ mutationFn: addressApi.remove, onSuccess: async () => { setNotice('Địa chỉ đã được xóa.'); await client.invalidateQueries({ queryKey: ['auth', 'me'] }) }, onError: (caught) => setError(getApiErrorMessage(caught)) })
  const removeWishlist = useMutation({ mutationFn: wishlistApi.toggle, onSuccess: () => client.invalidateQueries({ queryKey: ['wishlist'] }), onError: (caught) => setError(getApiErrorMessage(caught)) })
  const selectTab = (tab: AccountTab) => { setNotice(''); setError(''); setProfileError(''); setProfileSaved(false); setParams({ tab }) }
  const clearProfileFeedback = () => { setProfileError(''); setProfileSaved(false) }
  const saveAddress = address.handleSubmit((values) => editingAddress ? updateAddress.mutate({ id: editingAddress, values }) : addAddress.mutate(values))

  return <main className="mx-auto min-h-[65vh] max-w-[1440px] px-5 py-8 sm:px-8 sm:py-12 lg:px-10">
    <header className="mb-8 border-b border-border pb-6"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-primary">Hiệu Sách Văn Chương · Tài khoản</p><h1 className="mt-2 text-4xl sm:text-5xl">Xin chào{account.data?.fullName ? `, ${account.data.fullName.split(' ').at(-1)}` : ''}</h1><p className="mt-3 text-sm text-muted">Quản lý hồ sơ, đơn mua và những cuốn sách bạn đã lưu.</p></header>
    {notice && <div className="mb-5"><Notice tone="success">{notice}</Notice></div>}{error && <div className="mb-5"><Notice tone="error">{error}</Notice></div>}
    <div className="grid items-start gap-6 lg:grid-cols-[245px_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Điều hướng tài khoản" className="rounded-2xl border border-border bg-card p-2"><p className="hidden px-3 pb-3 pt-2 text-[10px] font-semibold uppercase tracking-[.16em] text-muted lg:block">Tài khoản của tôi</p><div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-1">{accountTabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => selectTab(id)} aria-current={activeTab === id ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-xs transition-colors sm:text-sm lg:text-sm ${activeTab === id ? 'bg-subtle font-semibold text-primary' : 'text-muted hover:bg-background hover:text-foreground'}`}><Icon size={16}/>{label}{activeTab === id && <ArrowRight size={14} className="ml-auto hidden lg:block"/>}</button>)}</div></nav>

      <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6 lg:p-8">
        {activeTab === 'profile' && <div className="max-w-2xl space-y-6"><div><PanelHeading eyebrow="Hồ sơ của bạn" title="Thông tin tài khoản" description="Cập nhật thông tin liên hệ dùng cho các lần mua sắm tiếp theo."/><form onSubmit={profile.handleSubmit((values) => { clearProfileFeedback(); updateProfile.mutate(values) })} className="mt-7 grid gap-4 sm:grid-cols-2"><Field label="Họ và tên" htmlFor="fullName" error={profile.formState.errors.fullName?.message}><Input id="fullName" autoComplete="name" {...fullNameRegistration} onChange={(event) => { void fullNameRegistration.onChange(event); clearProfileFeedback() }}/></Field><Field label="Email" htmlFor="account-email" hint="Email đăng nhập không thể chỉnh sửa tại đây."><Input id="account-email" type="email" value={account.data?.email ?? ''} disabled className="bg-subtle text-muted"/></Field><Field label="Số điện thoại" htmlFor="phone" error={profile.formState.errors.phone?.message}><Input id="phone" type="tel" autoComplete="tel" {...phoneRegistration} onChange={(event) => { void phoneRegistration.onChange(event); clearProfileFeedback() }}/></Field><div className="flex items-end"><Button type="submit" disabled={updateProfile.isPending}>{updateProfile.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}{!updateProfile.isPending && <Check size={15}/>}</Button></div>{profileError && <div role="alert" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"><span>{profileError}</span></div>}{profileSaved && <div role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"><Check size={16} className="shrink-0" aria-hidden="true"/><span>Đã cập nhật thông tin tài khoản thành công.</span></div>}</form><div className="mt-4 rounded-xl border border-border bg-subtle p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">Xác minh email</p><p className="mt-1 text-xs text-muted">{account.data?.emailVerifiedAt ? 'Đã xác minh' : 'Chưa xác minh'} · {account.data?.email}</p></div>{!account.data?.emailVerifiedAt && <Button type="button" variant="outline" disabled={resendVerification.isPending} onClick={() => { setVerificationMessage(''); setVerificationError(''); resendVerification.mutate() }}>{resendVerification.isPending ? 'Đang gửi...' : 'Gửi lại email xác minh'}</Button>}</div>{verificationMessage && <p role="status" className="mt-3 text-sm text-emerald-800">{verificationMessage}</p>}{verificationError && <p role="alert" className="mt-3 text-sm text-red-700">{verificationError}</p>}</div></div>{account.data && !account.data.hasPassword ? <SetPasswordCard onSuccess={() => client.setQueryData(['auth', 'me'], (current: typeof account.data) => current ? { ...current, hasPassword: true } : current)}/> : <ChangePasswordCard/>}</div>}

        {activeTab === 'orders' && <div><PanelHeading eyebrow="Lịch sử mua hàng" title="Đơn hàng của tôi" description="Theo dõi trạng thái giao hàng, thanh toán và từng cuốn sách trong đơn."/>{orders.isLoading && <div className="mt-6 h-48 animate-pulse bg-subtle rounded-xl"/>}{orders.isError && <div className="mt-6"><Notice tone="error">Không tải được lịch sử đơn hàng.</Notice></div>}{orders.data?.length === 0 && <div className="mt-6 rounded-xl border border-border bg-subtle p-6 text-center"><PackageCheck className="mx-auto text-primary"/><p className="mt-3 font-display text-xl">Bạn chưa có đơn hàng nào.</p><Button asChild variant="outline" className="mt-4"><Link to="/books">Khám phá tủ sách</Link></Button></div>}<div className="mt-6 space-y-4">{orders.data?.map((order) => <OrderCard key={order.id} order={order}/>)}</div></div>}

        {activeTab === 'wishlist' && <div><PanelHeading eyebrow="Tủ sách cá nhân" title="Sách yêu thích" description="Những cuốn sách bạn muốn lưu lại cho lần đọc tiếp theo."/>{wishlist.isLoading && <div className="mt-6 h-48 animate-pulse bg-subtle rounded-xl"/>}{wishlist.isError && <div className="mt-6"><Notice tone="error">Không tải được danh sách yêu thích.</Notice></div>}{wishlist.data?.length === 0 && <div className="mt-6 rounded-xl border border-border bg-subtle p-7 text-center"><Heart className="mx-auto text-primary"/><p className="mt-3 font-display text-xl">Tủ sách đang chờ lựa chọn đầu tiên.</p><Button asChild variant="outline" className="mt-4"><Link to="/books">Tìm sách yêu thích</Link></Button></div>}<div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 xl:grid-cols-4">{wishlist.data?.map((item) => <div key={item.id}><BookCard book={item.book}/><button type="button" onClick={() => removeWishlist.mutate(item.bookId)} disabled={removeWishlist.isPending} className="mt-2 inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"><Heart size={14} className="fill-current"/>{removeWishlist.isPending ? 'Đang cập nhật…' : 'Bỏ yêu thích'}</button></div>)}</div></div>}

        {activeTab === 'addresses' && <div><PanelHeading eyebrow="Giao hàng thuận tiện" title="Địa chỉ giao hàng" description="Lưu địa chỉ nhận sách. Địa chỉ mặc định sẽ được điền nhanh khi thanh toán."/><div className="mt-6 grid gap-3 sm:grid-cols-2">{account.data?.addresses.map((item) => <article key={item.id} className="rounded-xl border border-border bg-card p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="font-display text-lg">{item.label}</h3>{item.isDefault && <span className="mt-1 inline-flex items-center gap-1 rounded-lg bg-subtle px-2 py-1 text-[10px] font-semibold text-primary rounded-xl"><Check size={12}/>Mặc định</span>}</div><button type="button" onClick={() => removeAddress.mutate(item.id)} disabled={removeAddress.isPending} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-red-50 hover:text-red-700" aria-label={`Xóa địa chỉ ${item.label}`}><Trash2 size={15}/></button></div><p className="mt-3 text-sm font-medium">{item.recipient} · {item.phone}</p><p className="mt-1 text-xs leading-5 text-muted">{item.street}, {item.ward}, {item.district}, {item.province}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => { setEditingAddress(item.id); address.reset({ label: item.label, recipient: item.recipient, phone: item.phone, province: item.province, provinceId: item.provinceId ?? 0, district: item.district, districtId: item.districtId ?? 0, ward: item.ward, wardCode: item.wardCode ?? '', street: item.street, isDefault: item.isDefault }) }} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-subtle">Chỉnh sửa</button>{!item.isDefault && <button type="button" onClick={() => updateAddress.mutate({ id: item.id, values: { label: item.label, recipient: item.recipient, phone: item.phone, province: item.province, provinceId: item.provinceId ?? 0, district: item.district, districtId: item.districtId ?? 0, ward: item.ward, wardCode: item.wardCode ?? '', street: item.street, isDefault: true } })} className="min-h-9 rounded-lg px-2 text-xs text-muted hover:bg-subtle hover:text-foreground">Đặt mặc định</button>}</div></article>)}</div>
          <div className="mt-7 border-t border-border pt-6"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-xl">{editingAddress ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'}</h2>{editingAddress && <button type="button" onClick={() => { setEditingAddress(null); address.reset(emptyAddress) }} className="min-h-9 text-xs text-muted hover:text-primary">Hủy chỉnh sửa</button>}</div><form onSubmit={saveAddress} className="grid gap-3 sm:grid-cols-2"><Field label="Tên gợi nhớ" htmlFor="label" error={address.formState.errors.label?.message}><Input id="label" placeholder="Nhà riêng" {...address.register('label')}/></Field><Field label="Người nhận" htmlFor="recipient" error={address.formState.errors.recipient?.message}><Input id="recipient" {...address.register('recipient')}/></Field><Field label="Số điện thoại" htmlFor="phone-address" error={address.formState.errors.phone?.message}><Input id="phone-address" type="tel" {...address.register('phone')}/></Field><div className="sm:col-span-2"><GhnAddressFields idPrefix="saved-address" value={{ province: address.watch('province'), provinceId: address.watch('provinceId') || null, district: address.watch('district'), districtId: address.watch('districtId') || null, ward: address.watch('ward'), wardCode: address.watch('wardCode') || null }} onChange={(next) => { if ('province' in next) address.setValue('province', next.province ?? '', { shouldValidate: true }); if ('provinceId' in next) address.setValue('provinceId', next.provinceId ?? 0, { shouldValidate: true }); if ('district' in next) address.setValue('district', next.district ?? '', { shouldValidate: true }); if ('districtId' in next) address.setValue('districtId', next.districtId ?? 0, { shouldValidate: true }); if ('ward' in next) address.setValue('ward', next.ward ?? '', { shouldValidate: true }); if ('wardCode' in next) address.setValue('wardCode', next.wardCode ?? '', { shouldValidate: true }) }} errors={{ province: address.formState.errors.provinceId?.message, district: address.formState.errors.districtId?.message, ward: address.formState.errors.wardCode?.message }}/></div><div className="sm:col-span-2"><Field label="Số nhà, tên đường" htmlFor="street" error={address.formState.errors.street?.message}><Input id="street" {...address.register('street')}/></Field></div><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" {...address.register('isDefault')} className="size-4 accent-primary"/>Đặt làm địa chỉ mặc định</label><div className="sm:col-span-2"><Button type="submit" variant="outline" disabled={addAddress.isPending || updateAddress.isPending}><Plus size={16}/>{editingAddress ? 'Lưu địa chỉ' : 'Thêm địa chỉ'}</Button></div></form></div>
        </div>}
      </section>
    </div>
  </main>
}

function PanelHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="border-b border-border pb-5"><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-primary">{eyebrow}</p><h2 className="mt-2 text-2xl sm:text-3xl">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{description}</p></header>
}

function SetPasswordCard({ onSuccess }: { onSuccess: () => void }) {
  const [visible, setVisible] = useState({ password: false, confirmPassword: false })
  const [apiError, setApiError] = useState('')
  const form = useForm<SetPasswordValues>({ resolver: zodResolver(setPasswordFormSchema), defaultValues: { password: '', confirmPassword: '' } })
  const mutation = useMutation({
    mutationFn: authApi.setPassword,
    onSuccess: () => { form.reset({ password: '', confirmPassword: '' }); setApiError(''); onSuccess() },
    onError: (error) => setApiError(getApiErrorMessage(error, 'Không thể thiết lập mật khẩu. Vui lòng thử lại.')),
  })
  const passwordField = (name: keyof SetPasswordValues, label: string) => {
    const registration = form.register(name)
    const fieldError = form.formState.errors[name]?.message
    return <Field key={name} label={label} htmlFor={`setup-${name}`} error={fieldError}>
      <div className="relative">
        <Input id={`setup-${name}`} type={visible[name] ? 'text' : 'password'} autoComplete="new-password" aria-invalid={Boolean(fieldError)} className="rounded-full pr-12" {...registration} onChange={(event) => { void registration.onChange(event); setApiError('') }}/>
        <button type="button" onClick={() => setVisible((state) => ({ ...state, [name]: !state[name] }))} className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35" aria-label={`${visible[name] ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`} aria-pressed={visible[name]}>{visible[name] ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
      </div>
    </Field>
  }
  return <article className="rounded-2xl border border-[#d6c7b2] bg-[#faf6ee]/80 p-5 sm:p-6">
    <PanelHeading eyebrow="BẢO MẬT TÀI KHOẢN" title="Thiết lập mật khẩu đăng nhập" description="Tạo mật khẩu để có thể đăng nhập bằng email bên cạnh Google. Email của bạn cần được xác minh trước."/>
    <form onSubmit={form.handleSubmit(({ password }) => { setApiError(''); mutation.mutate(password) })} className="mt-6 grid gap-5 md:grid-cols-2" noValidate>
      {passwordField('password', 'Mật khẩu mới')}
      {passwordField('confirmPassword', 'Xác nhận mật khẩu')}
      <div className="md:col-span-2">{apiError && <p className="mb-3 text-sm font-medium text-red-700" role="alert">{apiError}</p>}<Button type="submit" disabled={mutation.isPending} className="rounded-full">{mutation.isPending ? 'Đang thiết lập...' : 'Thiết lập mật khẩu'}{!mutation.isPending && <Check size={15}/>}</Button></div>
    </form>
  </article>
}

function ChangePasswordCard() {
  const [visible, setVisible] = useState<Record<PasswordFieldName, boolean>>({ currentPassword: false, newPassword: false, confirmPassword: false })
  const [success, setSuccess] = useState('')
  const [apiError, setApiError] = useState('')
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })
  const mutation = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      form.reset({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setApiError('')
      setSuccess('Mật khẩu đã được cập nhật thành công.')
    },
    onError: (error) => {
      setSuccess('')
      setApiError(getApiErrorMessage(error, 'Không thể cập nhật mật khẩu. Vui lòng thử lại.'))
    },
  })

  const passwordField = (name: PasswordFieldName, label: string, autoComplete: string) => {
    const registration = form.register(name)
    const fieldError = form.formState.errors[name]?.message
    return <Field key={name} label={label} htmlFor={name} error={fieldError}>
      <div className="relative">
        <Input id={name} type={visible[name] ? 'text' : 'password'} autoComplete={autoComplete} aria-invalid={Boolean(fieldError)} className="rounded-full pr-12" {...registration} onChange={(event) => { void registration.onChange(event); setApiError(''); setSuccess('') }}/>
        <button type="button" onClick={() => setVisible((state) => ({ ...state, [name]: !state[name] }))} className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35" aria-label={`${visible[name] ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`} aria-pressed={visible[name]}>
          {visible[name] ? <EyeOff size={17}/> : <Eye size={17}/>}
        </button>
      </div>
    </Field>
  }

  return <article className="rounded-2xl border border-[#d6c7b2] bg-[#faf6ee]/80 p-5 sm:p-6">
    <PanelHeading eyebrow="BẢO MẬT TÀI KHOẢN" title="Đổi mật khẩu" description="Nhập mật khẩu hiện tại để xác nhận thay đổi bảo mật cho tài khoản của bạn."/>
    <form onSubmit={form.handleSubmit((values) => { setApiError(''); setSuccess(''); mutation.mutate(values) })} className="mt-6 grid gap-5 md:grid-cols-2" noValidate>
      {passwordField('currentPassword', 'Mật khẩu hiện tại', 'current-password')}
      {passwordField('newPassword', 'Mật khẩu mới', 'new-password')}
      {passwordField('confirmPassword', 'Xác nhận mật khẩu mới', 'new-password')}
      <div className="md:col-span-2">
        {apiError && <p className="mb-3 text-sm font-medium text-red-700" role="alert">{apiError}</p>}
        {success && <p className="mb-3 text-sm font-medium text-emerald-800" role="status" aria-live="polite">{success}</p>}
        <Button type="submit" disabled={mutation.isPending} className="rounded-full">
          {mutation.isPending ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}{!mutation.isPending && <Check size={15}/>}
        </Button>
      </div>
    </form>
  </article>
}

function OrderCard({ order }: { order: Order }) {
  return <article className="rounded-xl border border-border bg-card"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-subtle px-4 py-3 sm:px-5"><div><p className="text-[10px] font-semibold uppercase tracking-[.13em] text-muted">Mã đơn hàng</p><Link to={`/account/orders/${order.id}`} className="mt-1 inline-block text-sm font-semibold hover:text-primary">{order.orderNumber}</Link><p className="mt-1 text-xs text-muted">{new Date(order.createdAt).toLocaleDateString('vi-VN', { dateStyle: 'long' })}</p></div><div className="flex flex-col items-start gap-1 sm:items-end"><span className={`px-2.5 py-1 text-[10px] font-semibold ${statusStyle(order.status)}`}>{orderStatusText(order.status)}</span><span className="text-[10px] text-muted">{paymentText(order.paymentStatus)} · {order.paymentMethod === 'COD' ? 'COD' : 'VNPay'}</span></div></header><div className="divide-y divide-border px-4 sm:px-5">{order.items.map((item) => <div key={item.id} className="flex items-center gap-3 py-3"><div className="w-12 shrink-0"><BookCover book={{ id: item.id, title: item.titleSnapshot, author: item.authorSnapshot, coverUrl: item.coverSnapshot, category: { name: 'Sách' } }}/></div><div className="min-w-0 flex-1"><p className="line-clamp-2 font-display text-sm">{item.titleSnapshot}</p><p className="mt-1 text-xs text-muted">{item.quantity} cuốn × {money(item.priceVnd)}</p></div><span className="shrink-0 text-xs font-semibold">{money(item.priceVnd * item.quantity)}</span></div>)}</div><footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5"><span className="text-xs text-muted">{order.items.length} đầu sách</span><div className="flex items-center gap-4"><p className="text-xs">Tổng tiền <strong className="ml-1 text-sm text-primary">{money(order.totalVnd)}</strong></p><Link to={`/account/orders/${order.id}`} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-primary">Chi tiết <ArrowRight size={14}/></Link></div></footer></article>
}

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['orders', id], queryFn: () => orderApi.detail(id), enabled: Boolean(id) })
  const cancel = useMutation({ mutationFn: () => orderApi.cancel(id), onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ['orders'] }), client.invalidateQueries({ queryKey: ['orders', id] })]) } })
  const [trackingCopied, setTrackingCopied] = useState(false)
  const order = query.data
  return <main className="mx-auto min-h-[60vh] max-w-5xl px-5 py-10 sm:px-8 sm:py-14"><Link to="/account?tab=orders" className="inline-flex min-h-10 items-center gap-2 text-sm text-muted"><ArrowLeft size={16}/>Đơn hàng của tôi</Link>{query.isLoading && <div className="mt-8 h-64 animate-pulse bg-subtle rounded-xl"/>}{query.isError && <div className="mt-8"><Notice tone="error">Không tìm thấy đơn hàng.</Notice></div>}{order && <><div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6"><div><p className="text-xs font-semibold uppercase tracking-[.15em] text-primary">Chi tiết đơn hàng</p><h1 className="mt-2 text-4xl">{order.orderNumber}</h1><p className="mt-2 text-sm text-muted">Đặt ngày {new Date(order.createdAt).toLocaleString('vi-VN')}</p></div><span className={`px-4 py-2 text-sm font-semibold ${statusStyle(order.status)}`}>{orderStatusText(order.status)}</span></div><div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]"><section className="divide-y divide-border border border-border bg-card px-5 rounded-xl">{order.items.map((item) => <div key={item.id} className="flex items-center gap-4 py-4"><div className="w-16 shrink-0"><BookCover book={{ id: item.id, title: item.titleSnapshot, author: item.authorSnapshot, coverUrl: item.coverSnapshot, category: { name: 'Sách' } }}/></div><div className="min-w-0 flex-1"><h2 className="font-display text-lg">{item.titleSnapshot}</h2><p className="mt-1 text-xs text-muted">{item.authorSnapshot} · {item.quantity} cuốn × {money(item.priceVnd)}</p></div><span className="text-sm font-semibold">{money(item.priceVnd * item.quantity)}</span></div>)}</section><aside className="h-fit rounded-xl border border-[#d6c7b2] bg-subtle p-5"><h2 className="text-2xl">Tóm tắt</h2><div className="mt-4 space-y-3 border-b border-[#d6c7b2] pb-4 text-sm"><p className="flex justify-between"><span className="text-muted">Tạm tính</span>{money(order.subtotalVnd)}</p><p className="flex justify-between"><span className="text-muted">Ưu đãi</span>−{money(order.discountVnd)}</p><p className="flex justify-between"><span className="text-muted">Giao hàng</span>{money(order.shippingVnd)}</p></div><p className="mt-4 flex justify-between font-semibold"><span>Tổng cộng</span><span className="text-primary">{money(order.totalVnd)}</span></p><div className="mt-5 border-t border-[#d6c7b2] pt-4 text-sm"><p className="font-semibold">Thanh toán {order.paymentMethod === 'COD' ? 'khi nhận hàng' : 'qua VNPay'}</p><p className="mt-1 text-xs text-muted">{paymentText(order.paymentStatus)}</p></div><div className="mt-5 border-t border-[#d6c7b2] pt-4 text-sm"><p className="font-semibold">Đơn vị vận chuyển</p><p className="mt-1 text-xs text-muted">{({GHN:"Giao Hàng Nhanh (GHN)",LALAMOVE:"Lalamove",AHAMOVE:"AhaMove"} as Record<string,string>)[order.shippingProvider ?? order.carrierName ?? "GHN"] ?? "Đơn vị vận chuyển"}</p>{order.paymentMethod === 'VNPAY' && order.paymentStatus !== 'PAID' && <p className="mt-2 rounded-xl bg-[#f2eadc] px-3 py-2 text-xs text-muted">Đang chờ thanh toán VNPay để tạo vận đơn.</p>}{order.trackingCode && <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#d6c7b2] bg-[#faf6f0] px-3 py-2 text-xs"><code className="break-all font-semibold">{order.trackingCode}</code><button type="button" onClick={async () => { await navigator.clipboard.writeText(order.trackingCode!); setTrackingCopied(true); window.setTimeout(() => setTrackingCopied(false), 1800) }} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d6c7b2] px-2.5 py-1.5 text-[10px] font-semibold text-primary">{trackingCopied ? <Check size={12}/> : <Copy size={12}/>} {trackingCopied ? 'Đã chép' : 'Sao chép'}</button></div>}</div>{order.shippingTrackingUrl && <a href={order.shippingTrackingUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-primary underline">Theo dõi hành trình</a>}<div className="mt-5 border-t border-[#d6c7b2] pt-4 text-sm"><p className="font-semibold">Giao đến</p><p className="mt-2 leading-6 text-muted">{order.recipient} · {order.phone}<br/>{order.street}, {order.ward}, {order.district}, {order.province}</p></div>{['PLACED', 'PENDING_PAYMENT'].includes(order.status) && order.paymentStatus !== 'PAID' && <><Button variant="outline" className="mt-5 w-full" disabled={cancel.isPending} onClick={() => cancel.mutate()}>Hủy đơn hàng</Button>{cancel.isError && <p className="mt-2 text-xs text-red-700">{getApiErrorMessage(cancel.error)}</p>}</>}</aside></div></>}</main>
}

export function OrdersPage() {
  const query = useQuery({ queryKey: ['orders'], queryFn: orderApi.list })
  return <main className="mx-auto min-h-[60vh] max-w-5xl px-5 py-10 sm:px-8 sm:py-14"><Link to="/account?tab=profile" className="inline-flex min-h-10 items-center gap-2 text-sm text-muted"><ArrowLeft size={16}/>Tài khoản</Link><h1 className="mt-4 text-4xl">Đơn hàng của tôi</h1><p className="mt-2 text-sm text-muted">Xem trạng thái thanh toán và giao hàng.</p>{query.isLoading && <div className="mt-6 h-44 animate-pulse bg-subtle rounded-xl"/>}{query.isError && <div className="mt-6"><Notice tone="error">Không tải được đơn hàng.</Notice></div>}{query.data?.length === 0 && <p className="mt-6 rounded-xl border border-border bg-subtle p-5 text-sm text-muted">Bạn chưa có đơn hàng nào.</p>}<div className="mt-5 space-y-4">{query.data?.map((order) => <OrderCard key={order.id} order={order}/>)}</div><Button asChild className="mt-6"><Link to="/books">Tiếp tục mua sách</Link></Button></main>
}
