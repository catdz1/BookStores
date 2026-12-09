import { ArrowUpRight, Construction } from 'lucide-react'
import { Link } from 'react-router-dom'

export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return <section className="rounded-[8px] border border-border bg-white p-6 md:p-8">
    <div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-amber">Không gian vận hành</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.02em]">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p></div><span className="grid size-12 place-items-center rounded-[8px] bg-[#faf2ee] text-amber"><Construction size={21}/></span></div>
    <div className="mt-8 border-t border-border pt-6"><p className="text-sm font-medium">Khu vực này đã sẵn sàng cho bước hoàn thiện nghiệp vụ.</p><p className="mt-1 text-xs leading-5 text-muted">Menu và đường dẫn đã được thiết lập. Nội dung quản lý chi tiết sẽ được triển khai ở bước tiếp theo.</p><Link to="/" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-[8px] border border-border px-3.5 text-xs font-medium transition hover:border-amber hover:text-amber">Về tổng quan <ArrowUpRight size={14}/></Link></div>
  </section>
}
