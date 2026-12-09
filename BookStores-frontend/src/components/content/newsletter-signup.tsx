import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Check, Sparkles } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { newsletterApi } from '../../features/api'
import { getApiErrorMessage } from '../../lib/api-client'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

const newsletterSchema = z.object({ email: z.string().trim().email('Nhập địa chỉ email hợp lệ.').max(254) })
type NewsletterValues = z.infer<typeof newsletterSchema>

export function NewsletterSignup({ title = 'Một lá thư nhỏ, một gợi ý đọc hay.', description = 'Nhận tin về sách mới, bài viết biên tập và những lựa chọn đáng đọc từ Hiệu Sách Văn Chương.', eyebrow = 'Thư từ hiệu sách' }: { title?: string; description?: string; eyebrow?: string }) {
  const form = useForm<NewsletterValues>({ resolver: zodResolver(newsletterSchema), defaultValues: { email: '' } })
  const subscribe = useMutation({ mutationFn: newsletterApi.subscribe, onSuccess: () => form.reset() })
  return <section className="mx-auto mb-16 max-w-[1440px] px-5 sm:px-8 lg:px-10"><div className="grid gap-7 rounded-2xl border border-[#d6c7b2] bg-gradient-to-br from-card to-[#f5ede0] px-6 py-8 shadow-[0_14px_36px_-30px_rgba(68,39,19,.32)] sm:px-10 sm:py-10 lg:grid-cols-[1fr_.85fr] lg:items-center"><div><p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em] text-primary"><Sparkles size={14}/>{eyebrow}</p><h2 className="mt-3 max-w-xl text-3xl leading-tight sm:text-4xl">{title}</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted">{description}</p></div><form onSubmit={form.handleSubmit((values) => subscribe.mutate(values.email))} noValidate className="space-y-3"><label htmlFor="newsletter-email" className="text-xs font-semibold">Địa chỉ email</label><div className="flex flex-col gap-2 sm:flex-row"><Input id="newsletter-email" type="email" autoComplete="email" placeholder="ban@example.com" {...form.register('email')} className="min-h-12 rounded-full border-[#d6c7b2] bg-card"/><Button type="submit" disabled={subscribe.isPending} className="min-h-12 shrink-0 rounded-full">{subscribe.isPending ? 'Đang đăng ký…' : 'Đăng ký nhận tin'} <ArrowRight size={15}/></Button></div>{form.formState.errors.email && <p className="text-xs text-red-700" role="alert">{form.formState.errors.email.message}</p>}{subscribe.isSuccess && <p className="flex items-center gap-1.5 text-xs text-emerald-800" role="status"><Check size={15}/>Đăng ký thành công. Hẹn gặp bạn trong lá thư tiếp theo!</p>}{subscribe.isError && <p className="text-xs text-red-700" role="alert">{getApiErrorMessage(subscribe.error, 'Chưa đăng ký được. Vui lòng thử lại.')}</p>}<p className="text-[10px] text-muted">Chỉ gửi những nội dung về sách. Bạn có thể dừng nhận thư bất cứ lúc nào.</p></form></div></section>
}
