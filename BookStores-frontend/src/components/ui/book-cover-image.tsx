import { useState } from 'react'

type BookCoverImageProps = {
  src?: string | null
  title: string
  author: string
  className?: string
}

export function BookCoverImage({ src, title, author, className = '' }: BookCoverImageProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const imageFailed = !src || failedSource === src

  return <div className={`book-cover-image relative isolate flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg bg-[#2d221b] text-[#f2eadc] shadow-md ${className}`} role="img" aria-label={`Bìa sách ${title} của ${author}`}>
    {src && <img src={src} alt="" aria-hidden="true" loading="lazy" onLoad={(event) => { if (event.currentTarget.naturalWidth <= 10) setFailedSource(src) }} onError={() => setFailedSource(src)} className={`absolute inset-0 size-full object-cover transition-opacity duration-200 ${imageFailed ? 'opacity-0' : 'opacity-100'}`}/>}
    {imageFailed && <div className="absolute inset-[4%] flex flex-col items-center justify-center border border-[#b07d3b] bg-[radial-gradient(ellipse_at_top_right,#5c2318_0%,#2d221b_65%)] px-[9%] py-[8%] text-center shadow-[inset_0_0_0_3px_#2d221b,inset_0_0_0_4px_rgba(176,125,59,.55)]">
      <span className="text-[8px] font-semibold uppercase tracking-[.28em] text-[#d8b77f]">Hiệu Sách Văn Chương</span>
      <span className="my-[9%] h-px w-10 bg-[#b07d3b]" aria-hidden="true"/>
      <span className="line-clamp-5 font-display text-[clamp(15px,2.3vw,27px)] font-semibold leading-[1.12] text-[#f2eadc]">{title}</span>
      <span className="mt-[9%] max-w-full text-[clamp(9px,1vw,12px)] leading-snug text-[#d6c7b2]">{author}</span>
      <span className="mt-auto pt-5 text-[8px] uppercase tracking-[.2em] text-[#b07d3b]">Ấn bản tuyển chọn</span>
    </div>}
  </div>
}
