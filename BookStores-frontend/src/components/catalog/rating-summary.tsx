import { Star } from 'lucide-react'

export function RatingSummary({ rating, count, compact = false }: { rating: number; count: number; compact?: boolean }) {
  const label = count ? `${rating.toFixed(1)} trên 5 sao, ${count} đánh giá` : 'Chưa có đánh giá'
  return <span role="img" className={`inline-flex items-center gap-1.5 ${compact ? 'text-xs' : 'text-sm'}`} aria-label={label}>
    <span className="inline-flex items-center gap-0.5 text-amber-600" aria-hidden="true">
      {Array.from({ length: 5 }, (_, index) => <Star key={index} size={compact ? 13 : 16} className={count && index < Math.round(rating) ? 'fill-current' : ''}/>)}
    </span>
    <span className="font-medium">{count ? rating.toFixed(1) : '—'}</span>
    <span className="text-muted">({count})</span>
  </span>
}
