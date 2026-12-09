import { zodResolver } from '@hookform/resolvers/zod'
import { Star } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { reviewApi } from '../../features/api'
import { useAuth } from '../../features/auth/auth-context'
import { getApiErrorMessage } from '../../lib/api-client'
import type { Review } from '../../types'
import { Button } from '../ui/button'
import { Field } from '../ui/field'
import { Notice } from '../ui/notice'
import { RatingSummary } from './rating-summary'

const schema = z.object({ rating: z.number().int().min(1, 'Hãy chọn số sao.').max(5), comment: z.string().trim().min(3, 'Nhận xét cần ít nhất 3 ký tự.').max(2000, 'Nhận xét không được dài quá 2.000 ký tự.') })
type FormValues = z.infer<typeof schema>

export function ReviewSection({ bookId, averageRating, reviewCount }: { bookId: string; averageRating: number; reviewCount: number }) {
  const { user } = useAuth()
  const client = useQueryClient()
  const reviews = useQuery({ queryKey: ['reviews', bookId], queryFn: () => reviewApi.list(bookId) })
  const mine = useQuery({ queryKey: ['reviews', 'mine', bookId], queryFn: () => reviewApi.mine(bookId), enabled: Boolean(user) })
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { rating: 5, comment: '' } })
  useEffect(() => { if (mine.data?.review) form.reset({ rating: mine.data.review.rating, comment: mine.data.review.comment }) }, [form, mine.data])
  const save = useMutation({
    mutationFn: (values: FormValues) => reviewApi.save(bookId, values),
    onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: ['reviews', bookId] }), client.invalidateQueries({ queryKey: ['reviews', 'mine', bookId] }), client.invalidateQueries({ queryKey: ['catalog'] })]) },
  })
  const submit = form.handleSubmit((values) => save.mutate(values))
  return <section className="pt-2" aria-labelledby="reviews-heading">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-accent">Chia sẻ trải nghiệm</p><h2 id="reviews-heading" className="mt-2 font-display text-3xl">Đánh giá từ bạn đọc</h2></div><RatingSummary rating={averageRating} count={reviewCount}/></div>
    <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.72fr)]">
      <div className="space-y-4">
        {reviews.isLoading && <div className="h-28 animate-pulse rounded-2xl bg-subtle" role="status" aria-label="Đang tải đánh giá"/>}
        {reviews.isError && <div className="space-y-3"><Notice tone="error">Không tải được đánh giá. Vui lòng thử lại.</Notice><Button type="button" variant="outline" size="small" disabled={reviews.isFetching} onClick={() => void reviews.refetch()}>{reviews.isFetching ? 'Đang tải…' : 'Tải lại'}</Button></div>}
        {!reviews.isLoading && !reviews.isError && reviews.data?.length === 0 && <p className="rounded-2xl bg-subtle p-5 text-sm text-muted">Cuốn sách này chưa có nhận xét. Bạn có thể là người đầu tiên chia sẻ.</p>}
        {reviews.data?.map((review) => <ReviewCard key={review.id} review={review}/>) }
      </div>
      <div className="h-fit rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h3 className="font-display text-xl">{mine.data?.review ? 'Cập nhật đánh giá' : 'Viết đánh giá'}</h3>
        <p className="mt-1 text-sm text-muted">Chỉ khách hàng có đơn đã giao thành công mới được đánh giá.</p>
        {!user ? <p className="mt-5 text-sm">Vui lòng <Link to="/login" className="font-semibold text-primary underline underline-offset-4">đăng nhập</Link> để gửi nhận xét.</p>
          : mine.isLoading ? <div className="mt-5 h-24 animate-pulse rounded-xl bg-subtle" role="status" aria-label="Đang kiểm tra điều kiện đánh giá"/>
          : mine.isError ? <div className="mt-5 space-y-3"><Notice tone="error">Không kiểm tra được lịch sử đơn hàng.</Notice><Button type="button" variant="outline" size="small" disabled={mine.isFetching} onClick={() => void mine.refetch()}>{mine.isFetching ? 'Đang kiểm tra…' : 'Tải lại'}</Button></div>
          : !mine.data?.canReview ? <Notice tone="info">Bạn có thể viết đánh giá sau khi đơn hàng có cuốn sách này được giao thành công.</Notice>
          : <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
          <Field label="Số sao" htmlFor="review-rating" error={form.formState.errors.rating?.message}>
            <div id="review-rating" role="group" aria-label="Chọn số sao" className="flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} sao`} aria-pressed={form.watch('rating') >= value} onClick={() => form.setValue('rating', value, { shouldValidate: true })} className="grid size-11 place-items-center rounded-full text-amber-600 transition hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Star size={23} className={form.watch('rating') >= value ? 'fill-current' : ''}/></button>)}
            </div>
          </Field>
          <Field label="Nhận xét" htmlFor="review-comment" error={form.formState.errors.comment?.message} hint="Tối đa 2.000 ký tự.">
            <textarea id="review-comment" rows={5} maxLength={2000} {...form.register('comment')} className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15" placeholder="Điều bạn thích hoặc chưa phù hợp ở cuốn sách…"/>
          </Field>
          {save.isError && <Notice tone="error">{getApiErrorMessage(save.error, 'Chưa gửi được đánh giá. Vui lòng thử lại.')}</Notice>}
          {save.isSuccess && <Notice tone="success">Đánh giá của bạn đã được lưu.</Notice>}
          <Button disabled={save.isPending}>{save.isPending ? 'Đang lưu…' : 'Lưu đánh giá'}</Button>
        </form>}
      </div>
    </div>
  </section>
}

function ReviewCard({ review }: { review: Review }) {
  return <article className="rounded-2xl border border-border bg-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{review.user.fullName}</p><p className="mt-1 text-xs text-muted">{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(review.updatedAt))}</p></div><span className="inline-flex items-center gap-1 text-sm font-medium text-amber-700" aria-label={`${review.rating} trên 5 sao`}>{review.rating} <Star size={15} className="fill-current" aria-hidden="true"/></span></div>
    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted">{review.comment}</p>
  </article>
}
