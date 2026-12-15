type AdminPaginationProps = {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  extraText?: string
  disabled?: boolean
}

export function AdminPagination({ page, totalPages, onPageChange, extraText, disabled = false }: AdminPaginationProps) {
  const pages = Math.max(1, totalPages)
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
    <p className="text-[11px] text-muted">Trang {page} / {pages}{extraText ? <span className="ml-2">· {extraText}</span> : null}</p>
    <div className="flex items-center gap-2">
      <button type="button" disabled={disabled || page <= 1} onClick={() => onPageChange(Math.max(1, page - 1))} className="h-9 rounded-xl border border-border bg-white px-3.5 text-xs font-medium transition hover:border-amber hover:text-amber disabled:opacity-45">Trước</button>
      <button type="button" disabled={disabled || page >= pages} onClick={() => onPageChange(Math.min(pages, page + 1))} className="h-9 rounded-xl border border-border bg-white px-3.5 text-xs font-medium transition hover:border-amber hover:text-amber disabled:opacity-45">Sau</button>
    </div>
  </div>
}
