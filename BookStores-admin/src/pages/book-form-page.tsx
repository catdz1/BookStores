import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BookImage, Bold, Check, ImagePlus, Italic, LoaderCircle, List, Quote, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { adminApi, apiErrorMessage, type AdminBookInput } from '../lib/api'

const numeric = (label: string, min: number, max = 1_000_000) => z.string().trim().refine((value) => value !== '' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max, `${label} phải là số nguyên từ ${min.toLocaleString('vi-VN')} đến ${max.toLocaleString('vi-VN')}.`)
const optionalNumeric = (label: string, min: number, max = 1_000_000) => z.string().trim().refine((value) => value === '' || (Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max), `${label} không hợp lệ.`)

const formSchema = z.object({
  title: z.string().trim().min(2, 'Tên sách cần ít nhất 2 ký tự.').max(240),
  author: z.string().trim().min(2, 'Vui lòng nhập tên tác giả.').max(160),
  translator: z.string().trim().max(160),
  isbn: z.string().trim().refine((value) => value.replace(/\D/g, '').length === 13, 'ISBN-13 cần đủ 13 chữ số.'),
  publisher: z.string().trim().max(200),
  publishedYear: optionalNumeric('Năm xuất bản', 1000, 2100),
  pageCount: optionalNumeric('Số trang', 1, 100_000),
  format: z.enum(['Bìa mềm', 'Bìa cứng']),
  language: z.enum(['Tiếng Việt', 'Tiếng Anh']),
  description: z.string().trim().min(20, 'Mô tả nên có ít nhất 20 ký tự.').max(20_000),
  priceVnd: numeric('Giá niêm yết', 1, 100_000_000),
  salePrice: optionalNumeric('Giá khuyến mãi', 0, 100_000_000),
  sku: z.string().trim().max(64),
  stock: numeric('Tồn kho', 0),
  lowStockThreshold: numeric('Ngưỡng cảnh báo', 0),
  coverUrl: z.string().trim().refine((value) => value === '' || z.string().url().safeParse(value).success, 'Vui lòng nhập URL ảnh hợp lệ.'),
  cloudinaryId: z.string().trim(),
  galleryImages: z.array(z.string().url()).max(20),
  categoryId: z.string().min(1, 'Vui lòng chọn thể loại.'),
  featuredTags: z.array(z.string().max(40)).max(20),
  status: z.enum(['ACTIVE', 'HIDDEN', 'OUT_OF_STOCK']),
})

type FormValues = z.infer<typeof formSchema>
const initialValues: FormValues = { title: '', author: '', translator: '', isbn: '', publisher: '', publishedYear: '', pageCount: '', format: 'Bìa mềm', language: 'Tiếng Việt', description: '', priceVnd: '', salePrice: '', sku: '', stock: '0', lowStockThreshold: '10', coverUrl: '', cloudinaryId: '', galleryImages: [], categoryId: '', featuredTags: [], status: 'ACTIVE' }
const featuredOptions = ['Sách mới', 'Bán chạy', 'Biên tập khuyên đọc']

function inputClass(error?: boolean) {
  return `h-10 w-full rounded-[8px] border ${error ? 'border-red-400' : 'border-border'} bg-white px-3 text-xs outline-none transition placeholder:text-[#aaa19b] focus:border-amber focus:ring-2 focus:ring-amber/10`
}

export function BookFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const [localPreview, setLocalPreview] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [galleryUrl, setGalleryUrl] = useState('')
  const categories = useQuery({ queryKey: ['admin-categories'], queryFn: adminApi.categories })
  const bookQuery = useQuery({ queryKey: ['admin-book', id], queryFn: () => adminApi.book(id!), enabled: isEdit })
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: initialValues })
  const status = form.watch('status')
  const coverUrl = form.watch('coverUrl')
  const galleryImages = form.watch('galleryImages')
  const featuredTags = form.watch('featuredTags')

  useEffect(() => {
    if (!bookQuery.data) return
    const book = bookQuery.data
    form.reset({
      title: book.title, author: book.author, translator: book.translator ?? '', isbn: book.isbn ?? '', publisher: book.publisher ?? '',
      publishedYear: book.publishedYear?.toString() ?? '', pageCount: book.pageCount?.toString() ?? '', format: book.format === 'Bìa cứng' ? 'Bìa cứng' : 'Bìa mềm',
      language: book.language === 'Tiếng Anh' ? 'Tiếng Anh' : 'Tiếng Việt', description: book.description,
      priceVnd: book.priceVnd.toString(), salePrice: book.salePrice?.toString() ?? '', sku: book.sku ?? '', stock: book.stock.toString(),
      lowStockThreshold: book.lowStockThreshold.toString(), coverUrl: book.coverUrl ?? '', cloudinaryId: book.cloudinaryId ?? '', galleryImages: book.galleryImages ?? [],
      categoryId: book.categoryId, featuredTags: book.featuredTags ?? [], status: book.status,
    })
  }, [bookQuery.data, form])

  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview) }, [localPreview])

  const saveMutation = useMutation({
    mutationFn: async (payload: AdminBookInput) => isEdit ? adminApi.updateBook(id!, payload) : adminApi.createBook(payload),
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['admin-books'] }), queryClient.invalidateQueries({ queryKey: ['admin-categories'] }), queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })]); navigate('/books') },
  })
  const uploadMutation = useMutation({ mutationFn: adminApi.uploadCover, onSuccess: (asset) => { form.setValue('coverUrl', asset.coverUrl, { shouldDirty: true, shouldValidate: true }); form.setValue('cloudinaryId', asset.cloudinaryId, { shouldDirty: true }); if (localPreview) URL.revokeObjectURL(localPreview); setLocalPreview(''); setUploadError('') }, onError: (error) => setUploadError(apiErrorMessage(error)) })

  const submitForStatus = (nextStatus: FormValues['status']) => form.handleSubmit((values) => {
    const priceVnd = Number(values.priceVnd)
    const salePrice = values.salePrice === '' ? null : Number(values.salePrice)
    if (salePrice !== null && salePrice >= priceVnd) { form.setError('salePrice', { message: 'Giá khuyến mãi phải thấp hơn giá niêm yết.' }); return }
    const finalStatus = nextStatus === 'ACTIVE' && Number(values.stock) === 0 ? 'OUT_OF_STOCK' : nextStatus
    const payload: AdminBookInput = {
      title: values.title, author: values.author, translator: values.translator || null, isbn: values.isbn.replace(/\s|-/g, ''), publisher: values.publisher || null,
      publishedYear: values.publishedYear === '' ? null : Number(values.publishedYear), pageCount: values.pageCount === '' ? null : Number(values.pageCount),
      format: values.format, language: values.language, description: values.description, priceVnd, salePrice, compareAtVnd: isEdit ? bookQuery.data?.compareAtVnd ?? null : null,
      sku: values.sku || null, stock: Number(values.stock), lowStockThreshold: Number(values.lowStockThreshold), coverUrl: values.coverUrl || null,
      cloudinaryId: isEdit && values.coverUrl !== (bookQuery.data?.coverUrl ?? '') && values.cloudinaryId === (bookQuery.data?.cloudinaryId ?? '') ? null : values.cloudinaryId || null,
      galleryImages: values.galleryImages, categoryId: values.categoryId,
      featuredTags: values.featuredTags, featured: values.featuredTags.length > 0, status: finalStatus, active: finalStatus !== 'HIDDEN',
    }
    saveMutation.mutate(payload)
  })()

  const addGalleryImage = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (galleryImages.length >= 3) { setUploadError('Thư viện ảnh chỉ nhận tối đa 3 ảnh phụ.'); return }
    const parsed = z.string().url().safeParse(galleryUrl.trim())
    if (!parsed.success) { setUploadError('URL ảnh phụ cần hợp lệ và bắt đầu bằng http:// hoặc https://.'); return }
    if (galleryImages.includes(galleryUrl.trim())) { setGalleryUrl(''); return }
    form.setValue('galleryImages', [...galleryImages, galleryUrl.trim()], { shouldDirty: true, shouldValidate: true })
    setGalleryUrl(''); setUploadError('')
  }

  const formatDescription = (marker: string, block = false) => {
    const textarea = descriptionRef.current
    if (!textarea) return
    const value = form.getValues('description')
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = value.slice(start, end)
    const replacement = block ? `${marker}${selectedText || 'nội dung'}` : `${marker}${selectedText || 'nội dung'}${marker}`
    const next = `${value.slice(0, start)}${replacement}${value.slice(end)}`
    form.setValue('description', next, { shouldDirty: true, shouldValidate: true })
    requestAnimationFrame(() => { textarea.focus(); textarea.setSelectionRange(start + replacement.length, start + replacement.length) })
  }

  if (isEdit && bookQuery.isLoading) return <div role="status" className="rounded-[8px] border border-border bg-white p-8 text-sm text-muted">Đang tải thông tin sách…</div>
  if (isEdit && (bookQuery.isError || !bookQuery.data)) return <section role="alert" className="rounded-[8px] border border-red-200 bg-white p-6"><p className="font-medium text-red-800">Không tải được thông tin sách</p><p className="mt-1 text-sm text-muted">{apiErrorMessage(bookQuery.error)}</p><Link to="/books" className="mt-4 inline-block text-sm font-semibold text-amber">Quay lại danh sách</Link></section>

  const preview = localPreview || coverUrl
  const saving = saveMutation.isPending || uploadMutation.isPending

  return <div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><Link to="/books" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-amber"><ArrowLeft size={14}/>Quay lại Quản lý Sách</Link><p className="mt-4 text-[11px] font-semibold uppercase tracking-[.17em] text-amber">Danh mục sách</p><h1 className="mt-1 font-display text-3xl font-semibold">{isEdit ? 'Chỉnh sửa sách' : 'Thêm sách mới'}</h1><p className="mt-1 text-xs text-muted">Điền thông tin xuất bản, giá bán và cách hiển thị trong hiệu sách.</p></div><div className="flex flex-wrap gap-2"><Link to="/books" className="inline-flex h-10 items-center rounded-[8px] border border-border bg-white px-3.5 text-xs font-semibold">Hủy bỏ</Link><button disabled={saving} onClick={() => submitForStatus('HIDDEN')} className="h-10 rounded-[8px] border border-border bg-white px-3.5 text-xs font-semibold hover:border-amber hover:text-amber disabled:opacity-50">Lưu bản nháp</button><button disabled={saving} onClick={() => submitForStatus('ACTIVE')} className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-amber px-3.5 text-xs font-semibold text-white hover:bg-amber-hover disabled:opacity-50">{saving ? <LoaderCircle size={15} className="animate-spin"/> : <Check size={15}/>}Lưu & Xuất bản</button></div></div>
    {saveMutation.isError && <p role="alert" className="mb-4 rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{apiErrorMessage(saveMutation.error)}</p>}

    <form onSubmit={(event) => { event.preventDefault(); void submitForStatus(status) }} className="grid items-start gap-4 xl:grid-cols-[2fr_1fr]">
      <div className="space-y-4">
        <Card title="Thông tin cơ bản" description="Các thông tin nhận diện và xuất bản của ấn phẩm.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên sách" required error={form.formState.errors.title?.message} className="sm:col-span-2"><input {...form.register('title')} className={inputClass(Boolean(form.formState.errors.title))} placeholder="Ví dụ: Nhà giả kim"/></Field>
            <Field label="Tác giả" required error={form.formState.errors.author?.message}><input {...form.register('author')} className={inputClass(Boolean(form.formState.errors.author))} placeholder="Tên tác giả"/></Field>
            <Field label="Dịch giả"><input {...form.register('translator')} className={inputClass()} placeholder="Tên dịch giả (nếu có)"/></Field>
            <Field label="Mã ISBN-13" required error={form.formState.errors.isbn?.message}><input {...form.register('isbn')} className={inputClass(Boolean(form.formState.errors.isbn))} placeholder="978604..." inputMode="numeric"/></Field>
            <Field label="Nhà xuất bản"><input {...form.register('publisher')} className={inputClass()} placeholder="Nhà xuất bản"/></Field>
            <Field label="Năm xuất bản" error={form.formState.errors.publishedYear?.message}><input {...form.register('publishedYear')} className={inputClass(Boolean(form.formState.errors.publishedYear))} inputMode="numeric" placeholder="2025"/></Field>
            <Field label="Số trang" error={form.formState.errors.pageCount?.message}><input {...form.register('pageCount')} className={inputClass(Boolean(form.formState.errors.pageCount))} inputMode="numeric" placeholder="320"/></Field>
            <Field label="Loại bìa" className="sm:col-span-2"><div className="grid grid-cols-2 gap-2">{(['Bìa mềm', 'Bìa cứng'] as const).map((value) => <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-[8px] border px-3 text-xs ${form.watch('format') === value ? 'border-amber bg-[#fff8f5] text-amber' : 'border-border'}`}><input type="radio" value={value} {...form.register('format')} className="accent-[#b45309]"/>{value}</label>)}</div></Field>
            <Field label="Ngôn ngữ" className="sm:col-span-2"><div className="flex gap-2">{(['Tiếng Việt', 'Tiếng Anh'] as const).map((value) => <label key={value} className={`flex min-h-10 flex-1 cursor-pointer items-center gap-2 rounded-[8px] border px-3 text-xs ${form.watch('language') === value ? 'border-amber bg-[#fff8f5] text-amber' : 'border-border'}`}><input type="radio" value={value} {...form.register('language')} className="accent-[#b45309]"/>{value}</label>)}</div></Field>
          </div>
        </Card>

        <Card title="Mô tả & Giới thiệu sách" description="Tóm tắt cốt truyện, chủ đề và điểm đặc sắc của cuốn sách.">
          <div className="mb-2 flex items-center gap-1 rounded-t-[8px] border border-b-0 border-border bg-[#fcf9f7] p-1"><ToolbarButton icon={Bold} label="In đậm" onClick={() => formatDescription('**')}/><ToolbarButton icon={Italic} label="In nghiêng" onClick={() => formatDescription('_')}/><ToolbarButton icon={List} label="Danh sách" onClick={() => formatDescription('- ', true)}/><ToolbarButton icon={Quote} label="Trích dẫn" onClick={() => formatDescription('> ', true)}/><span className="ml-auto px-2 text-[10px] text-muted">Có thể dùng Markdown</span></div>
          <textarea {...form.register('description')} ref={(element) => { form.register('description').ref(element); descriptionRef.current = element }} rows={9} className={`w-full rounded-b-[8px] border ${form.formState.errors.description ? 'border-red-400' : 'border-border'} bg-white p-3 text-xs leading-6 outline-none focus:border-amber`} placeholder="Giới thiệu nội dung cuốn sách…"/>{form.formState.errors.description && <p className="mt-1.5 text-[10px] text-red-700">{form.formState.errors.description.message}</p>}
        </Card>

        <Card title="Giá bán & Kho hàng" description="Thiết lập giá niêm yết, giá ưu đãi và ngưỡng cảnh báo.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Giá niêm yết (₫)" required error={form.formState.errors.priceVnd?.message}><input {...form.register('priceVnd')} className={inputClass(Boolean(form.formState.errors.priceVnd))} inputMode="numeric" placeholder="125000"/></Field>
            <Field label="Giá khuyến mãi (₫)" error={form.formState.errors.salePrice?.message}><input {...form.register('salePrice')} className={inputClass(Boolean(form.formState.errors.salePrice))} inputMode="numeric" placeholder="Để trống nếu không giảm"/></Field>
            <Field label="Mã SKU"><input {...form.register('sku')} className={inputClass()} placeholder="BOOK-001"/></Field>
            <Field label="Số lượng tồn kho" required error={form.formState.errors.stock?.message}><input {...form.register('stock')} className={inputClass(Boolean(form.formState.errors.stock))} inputMode="numeric" placeholder="24"/></Field>
            <Field label="Ngưỡng cảnh báo sắp hết hàng" error={form.formState.errors.lowStockThreshold?.message} className="sm:col-span-2"><input {...form.register('lowStockThreshold')} className={inputClass(Boolean(form.formState.errors.lowStockThreshold))} inputMode="numeric"/><p className="mt-1 text-[10px] text-muted">Mặc định 10 cuốn. Hệ thống sẽ đưa sách vào danh sách cảnh báo khi tồn kho bằng hoặc thấp hơn ngưỡng.</p></Field>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <Card title="Ảnh bìa & Thư viện ảnh" description="Ảnh bìa hiển thị trên cửa hàng, tỷ lệ đề xuất 2:3.">
          <div className="mx-auto grid aspect-[2/3] w-full max-w-[220px] place-items-center overflow-hidden rounded-[8px] border border-dashed border-[#d8c7bc] bg-[#faf2ee]">{preview ? <img src={preview} alt="Xem trước ảnh bìa" className="h-full w-full object-cover" onError={() => setLocalPreview('')}/> : <div className="px-5 text-center text-muted"><BookImage size={28} className="mx-auto text-amber"/><p className="mt-2 text-xs">Chưa có ảnh bìa</p><p className="mt-1 text-[10px]">Tải ảnh hoặc nhập URL hợp lệ</p></div>}</div>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 5 * 1024 * 1024) { setUploadError('Ảnh không được vượt quá 5 MB.'); return } if (localPreview) URL.revokeObjectURL(localPreview); setLocalPreview(URL.createObjectURL(file)); setUploadError(''); uploadMutation.mutate(file); event.target.value = '' }}/>
          <button type="button" disabled={uploadMutation.isPending} onClick={() => fileInput.current?.click()} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-[8px] border border-border text-xs font-semibold hover:border-amber hover:text-amber disabled:opacity-50">{uploadMutation.isPending ? <LoaderCircle size={15} className="animate-spin"/> : <Upload size={15}/>}Chọn ảnh từ máy</button>
          <Field label="Hoặc dán URL ảnh bìa" error={form.formState.errors.coverUrl?.message} className="mt-4"><input {...form.register('coverUrl')} onChange={(event) => { form.setValue('coverUrl', event.target.value, { shouldDirty: true, shouldValidate: true }); if (localPreview) { URL.revokeObjectURL(localPreview); setLocalPreview('') } }} className={inputClass(Boolean(form.formState.errors.coverUrl))} placeholder="https://..."/></Field>
          {uploadError && <p className="mt-2 text-[10px] leading-4 text-red-700">{uploadError}</p>}
          <input type="hidden" {...form.register('cloudinaryId')}/>
          <div className="mt-5 border-t border-border pt-4"><p className="text-xs font-semibold">Ảnh phụ (tối đa 3)</p><div className="mt-3 flex gap-2"><input value={galleryUrl} onChange={(event) => setGalleryUrl(event.target.value)} onKeyDown={addGalleryImage} className={inputClass()} placeholder="Dán URL ảnh, nhấn Enter"/><button type="button" onClick={() => { const parsed = z.string().url().safeParse(galleryUrl.trim()); if (parsed.success && galleryImages.length < 3) { form.setValue('galleryImages', [...galleryImages, galleryUrl.trim()], { shouldDirty: true }); setGalleryUrl(''); setUploadError('') } else setUploadError(galleryImages.length >= 3 ? 'Thư viện ảnh chỉ nhận tối đa 3 ảnh phụ.' : 'Nhập URL ảnh hợp lệ trước khi thêm.') }} className="grid size-10 shrink-0 place-items-center rounded-[8px] border border-border hover:border-amber hover:text-amber" aria-label="Thêm ảnh"><ImagePlus size={16}/></button></div><div className="mt-3 grid grid-cols-3 gap-2">{galleryImages.slice(0, 3).map((url, index) => <div key={`${url}-${index}`} className="relative aspect-[2/3] overflow-hidden rounded-[6px] border border-border bg-[#faf2ee]"><img src={url} alt={`Ảnh phụ ${index + 1}`} className="h-full w-full object-cover"/><button type="button" onClick={() => form.setValue('galleryImages', galleryImages.filter((_, itemIndex) => itemIndex !== index), { shouldDirty: true })} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 text-red-700" aria-label={`Xóa ảnh phụ ${index + 1}`}><X size={12}/></button></div>)}</div></div>
        </Card>

        <Card title="Phân loại & Hiển thị" description="Chọn vị trí trong tủ sách và trạng thái trên cửa hàng.">
          <Field label="Thể loại" required error={form.formState.errors.categoryId?.message}><select {...form.register('categoryId')} className={inputClass(Boolean(form.formState.errors.categoryId))}><option value="">Chọn thể loại</option>{categories.data?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field>
          <div className="mt-4"><Field label="Thẻ nổi bật (Tags)"><FeaturedTags values={featuredTags} onChange={(values) => form.setValue('featuredTags', values, { shouldDirty: true })}/></Field></div>
          <fieldset className="mt-5"><legend className="text-xs font-medium">Trạng thái kinh doanh</legend><div className="mt-2 space-y-2">{([['ACTIVE', 'Đang bán'], ['HIDDEN', 'Tạm ẩn'], ['OUT_OF_STOCK', 'Hết hàng']] as const).map(([value, label]) => <label key={value} className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[8px] border px-3 text-xs ${status === value ? 'border-amber bg-[#fff8f5]' : 'border-border'}`}><input type="radio" value={value} {...form.register('status')} className="accent-[#b45309]"/><span className="flex-1">{label}</span>{status === value && <Check size={14} className="text-amber"/>}</label>)}</div></fieldset>
          <div className="mt-5 rounded-[8px] border border-border bg-[#fcf9f7] p-3"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Gợi ý nổi bật</p><div className="mt-2 space-y-2">{featuredOptions.map((tag) => <label key={tag} className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={featuredTags.includes(tag)} onChange={(event) => form.setValue('featuredTags', event.target.checked ? [...featuredTags, tag] : featuredTags.filter((item) => item !== tag), { shouldDirty: true })} className="size-4 accent-[#b45309]"/>{tag}</label>)}</div></div>
        </Card>
      </div>
    </form>
  </div>
}

function Card({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="rounded-[8px] border border-border bg-white p-5 md:p-6"><div className="mb-5 border-b border-border pb-4"><h2 className="font-display text-xl font-semibold">{title}</h2><p className="mt-1 text-[11px] leading-5 text-muted">{description}</p></div>{children}</section>
}

function Field({ label, required, error, className = '', children }: { label: string; required?: boolean; error?: string; className?: string; children: ReactNode }) {
  return <label className={`block ${className}`}><span className="mb-1.5 block text-[11px] font-medium">{label}{required && <i className="ml-1 not-italic text-red-600">*</i>}</span>{children}{error && <span className="mt-1 block text-[10px] text-red-700">{error}</span>}</label>
}

function ToolbarButton({ icon: Icon, label, onClick }: { icon: typeof Bold; label: string; onClick: () => void }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} className="grid size-8 place-items-center rounded-[6px] text-muted hover:bg-white hover:text-amber"><Icon size={15}/></button>
}

function FeaturedTags({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  const [draft, setDraft] = useState('')
  return <div><div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-[8px] border border-border bg-white p-2 focus-within:border-amber">{values.map((tag) => <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-[#f6efeb] px-2.5 py-1 text-[10px] font-medium">{tag}<button type="button" onClick={() => onChange(values.filter((value) => value !== tag))} aria-label={`Xóa thẻ ${tag}`} className="text-muted hover:text-red-700"><X size={12}/></button></span>)}<input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); const value = draft.trim(); if (value && !values.includes(value) && values.length < 20) onChange([...values, value]); setDraft('') } }} className="min-w-20 flex-1 px-1 text-[10px] outline-none" placeholder="Nhập thẻ và nhấn Enter"/></div><p className="mt-1 text-[10px] text-muted">Nhấn Enter để thêm thẻ.</p></div>
}
