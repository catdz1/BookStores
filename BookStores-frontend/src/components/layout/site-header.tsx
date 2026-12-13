import { useQuery } from '@tanstack/react-query'
import { gsap } from 'gsap'
import { ArrowRight, BookOpen, ChevronDown, Heart, LogOut, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { cartApi, catalogApi, wishlistApi } from '../../features/api'
import { useAuth } from '../../features/auth/auth-context'
import { useGuestCart } from '../../features/cart/cart-store'
import { usePublicSettings } from '../../features/use-public-settings'

const navClass = ({ isActive }: { isActive: boolean }) => `relative whitespace-nowrap py-2 text-sm font-medium transition-colors before:absolute before:-bottom-1 before:left-1/2 before:-translate-x-1/2 before:font-display before:text-[8px] before:italic before:text-primary before:content-['◆'] after:absolute after:bottom-0 after:left-1/2 after:h-px after:w-full after:-translate-x-1/2 after:origin-center after:scale-x-0 after:bg-[#b07d3b] after:transition-transform after:duration-300 hover:text-primary hover:after:scale-x-100 ${isActive ? 'font-semibold text-primary before:opacity-100 after:scale-x-100' : 'text-foreground/80 before:opacity-0'}`

const SOCIAL_LINKS = [
  { label: 'Facebook', href: 'https://www.facebook.com', icon: 'facebook' },
  { label: 'Instagram', href: 'https://www.instagram.com', icon: 'instagram' },
  { label: 'TikTok', href: 'https://www.tiktok.com', icon: 'tiktok' },
  { label: 'YouTube', href: 'https://www.youtube.com', icon: 'youtube' },
] as const

function SocialIcon({ name }: { name: typeof SOCIAL_LINKS[number]['icon'] }) {
  if (name === 'facebook') return <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true" focusable="false"><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2v-2c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V21h3.4Z"/></svg>
  if (name === 'instagram') return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.7" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
  if (name === 'tiktok') return <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true" focusable="false"><path d="M16.2 3h-3.4v12.3a2.8 2.8 0 1 1-2.4-2.8v-3.5a6.3 6.3 0 1 0 5.8 6.3V9.1a8 8 0 0 0 4.3 1.3V7a4.7 4.7 0 0 1-4.3-4Z"/></svg>
  return <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true" focusable="false"><path d="M23.3 7a3 3 0 0 0-2.1-2.1C19.4 4.4 12 4.4 12 4.4s-7.4 0-9.2.5A3 3 0 0 0 .7 7 31 31 0 0 0 .2 12a31 31 0 0 0 .5 5 3 3 0 0 0 2.1 2.1c1.8.5 9.2.5 9.2.5s7.4 0 9.2-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-5 31 31 0 0 0-.5-5ZM9.6 15.8V8.2l6.3 3.8-6.3 3.8Z"/></svg>
}

export function SiteHeader() {
  const marqueeRef = useRef<HTMLDivElement>(null)
  const [search, setSearch] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const publicSettings = usePublicSettings().data
  const categories = useQuery({ queryKey: ['catalog', 'categories'], queryFn: () => catalogApi.categories(), staleTime: 10_000 })
  const collections = (categories.data ?? []).filter((category) => category.showInMenu)
  const guestCount = useGuestCart((state) => Object.values(state.items).reduce((sum, item) => sum + item.quantity, 0))
  const serverCart = useQuery({ queryKey: ['cart'], queryFn: cartApi.get, enabled: Boolean(user), retry: false })
  const wishlist = useQuery({ queryKey: ['wishlist'], queryFn: wishlistApi.list, enabled: Boolean(user), retry: false })
  const cartCount = user ? serverCart.data?.itemCount ?? guestCount : guestCount
  const submitSearch = (event: FormEvent) => { event.preventDefault(); const term = search.trim(); navigate(`/books${term ? `?search=${encodeURIComponent(term)}` : ''}`); setMobileOpen(false) }
  const closeMenus = () => { setMenuOpen(false); setAccountOpen(false); setMobileOpen(false) }

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.to('.marquee-item', { xPercent: -100, ease: 'none', duration: 14, repeat: -1 })
    }, marqueeRef)
    return () => ctx.revert()
  }, [])

  return <header className="sticky top-0 z-40 border-b border-[#d6c7b2] bg-[#f5ede0]/95 shadow-[0_3px_18px_rgba(35,27,21,.08)] backdrop-blur-md">
    <div role="region" aria-label="Thông báo hiệu sách" tabIndex={0} className="marquee-viewport flex h-8 w-full items-center overflow-hidden bg-[#231b15] px-3 text-[10px] font-medium tracking-[.12em] text-[#f2eadc] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#b07d3b] sm:text-xs">
      <div ref={marqueeRef} className="marquee-track flex w-full">
        {[0, 1].map((copy) => <div key={copy} data-marquee-duplicate={copy === 1 ? 'true' : 'false'} aria-hidden={copy === 1} className="marquee-item flex w-full shrink-0 items-center justify-center whitespace-nowrap">
          <span>{publicSettings?.storeName ?? 'Hiệu Sách Văn Chương'} <span className="mx-1 text-[#b07d3b]">·</span> {publicSettings?.slogan ?? 'Mở trang sách, mở một thế giới.'} <span className="mx-1 text-[#b07d3b]">·</span> <span className="text-[#d6c7b2]">Miễn phí giao hàng từ {new Intl.NumberFormat('vi-VN').format(publicSettings?.freeShippingThreshold ?? 500_000)}đ</span></span>
        </div>)}
      </div>
    </div>
    <div className="mx-auto flex min-h-[78px] max-w-[1440px] items-center gap-2 px-2 sm:gap-4 sm:px-7 lg:px-10">
      <button type="button" onClick={() => setMobileOpen(!mobileOpen)} className="grid size-9 shrink-0 place-items-center rounded-full border border-[#d6c7b2] bg-[#faf6ee] text-foreground transition-colors hover:bg-primary hover:text-white sm:size-11 lg:hidden" aria-label={mobileOpen ? 'Đóng điều hướng' : 'Mở điều hướng'} aria-expanded={mobileOpen}>
        {mobileOpen ? <X size={19}/> : <Menu size={19}/>}
      </button>
      <Link to="/" onClick={closeMenus} className="group flex min-w-0 flex-1 items-center gap-1.5 text-foreground sm:flex-none sm:shrink-0 sm:gap-3" aria-label="Hiệu Sách Văn Chương — Trang chủ">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[#9a4608]/60 bg-[#faf6ee] text-primary shadow-[inset_0_0_0_2px_#faf6ee,inset_0_0_0_3px_#b07d3b] transition-colors group-hover:bg-[#e7dcc8] sm:size-11"><BookOpen size={17} className="sm:size-[19px]"/></span>
        <span className="min-w-0"><span className="block max-w-[100px] truncate font-display text-[13px] font-bold leading-tight tracking-[-.03em] min-[360px]:max-w-[128px] min-[360px]:text-[14px] sm:max-w-none sm:text-[19px]">Hiệu Sách Văn Chương</span><span className="mt-1 hidden text-[8px] font-semibold tracking-[.22em] text-muted sm:block">SÁCH & VĂN CHƯƠNG</span></span>
      </Link>

      <nav className="ml-3 hidden items-center gap-5 lg:flex xl:ml-7 xl:gap-7" aria-label="Điều hướng chính">
        <NavLink to="/" end className={navClass}>Trang chủ</NavLink>
        <div className="relative" onMouseEnter={() => { setMenuOpen(true); setAccountOpen(false) }} onMouseLeave={() => setMenuOpen(false)}>
          <button type="button" onClick={() => { setMenuOpen(true); setAccountOpen(false) }} onKeyDown={(event) => { if (event.key === 'Escape') setMenuOpen(false) }} className={`relative inline-flex min-h-11 items-center gap-1 whitespace-nowrap py-2 text-sm font-medium transition-colors hover:text-primary ${menuOpen ? 'font-semibold text-primary' : 'text-foreground/80'}`} aria-expanded={menuOpen} aria-controls="category-mega-menu">
            Thể loại <ChevronDown size={15} className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`}/>
          </button>
          {menuOpen && <div id="category-mega-menu" className="absolute left-1/2 top-[calc(100%+12px)] z-50 w-[min(760px,calc(100vw-32px))] -translate-x-1/2 rounded-2xl border border-[#d6c7b2] bg-[#faf6ee] p-5 shadow-[0_20px_40px_-15px_rgba(35,27,21,0.18)] before:absolute before:inset-x-0 before:-top-4 before:h-4 before:content-[''] sm:p-7" onKeyDown={(event) => { if (event.key === 'Escape') setMenuOpen(false) }}>
            <div className="mb-5 flex items-end justify-between border-b border-border pb-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-primary">Chọn theo tâm trạng</p><h2 className="mt-1 font-display text-2xl">Tủ sách của chúng tôi</h2></div><button onClick={() => setMenuOpen(false)} className="grid size-9 place-items-center text-muted hover:text-foreground" aria-label="Đóng menu thể loại"><X size={17}/></button></div>
            <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2">{collections.map((category, index) => <Link key={category.slug} to={`/books?category=${category.slug}`} onClick={closeMenus} className="group rounded-xl border border-transparent bg-[#e7dcc8]/60 px-4 py-3 transition-all duration-200 hover:translate-x-0.5 hover:border-[#d6c7b2] hover:bg-[#f5ede0]"><div className="flex items-start gap-3"><span className="shrink-0 font-display text-sm italic text-primary">{['I.', 'II.', 'III.', 'IV.'][index] ?? `${index + 1}.`}</span><div><p className="font-display text-[17px] leading-snug group-hover:text-primary">{category.name}</p><p className="mt-1.5 text-xs leading-5 text-muted">{category.description}</p></div></div></Link>)}</div>
            <Link to="/books" onClick={closeMenus} className="mt-6 inline-flex min-h-11 items-center gap-2 border-t border-border pt-4 text-sm font-semibold text-primary hover:text-primary-hover">Xem tất cả tủ sách <ArrowRight size={16}/></Link>
          </div>}
        </div>
        <NavLink to="/about" className={navClass}>Giới thiệu</NavLink>
        <NavLink to="/contact" className={navClass}>Liên hệ</NavLink>
        <NavLink to="/editorial" className={navClass}>Góc biên tập</NavLink>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <form onSubmit={submitSearch} role="search" className="hidden h-10 w-[min(23vw,250px)] items-center rounded-full border border-[#d6c7b2] bg-[#e7dcc8] px-3 transition-all duration-200 focus-within:w-[min(27vw,290px)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 xl:flex">
          <Search size={17} className="shrink-0 text-muted" aria-hidden="true"/><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Tìm sách hoặc tác giả" placeholder="Tìm sách, tác giả..." className="h-full w-full bg-transparent px-2 text-xs outline-none placeholder:text-muted"/>
        </form>
        <Link to="/account?tab=wishlist" className="relative grid size-8 place-items-center rounded-full border border-[#d6c7b2] bg-[#faf6ee] text-foreground transition-all duration-200 hover:border-primary hover:bg-primary hover:text-white sm:size-10" aria-label={`Yêu thích${wishlist.data?.length ? `, ${wishlist.data.length} sản phẩm` : ''}`}><Heart size={16} className="sm:size-[18px]"/>{Boolean(wishlist.data?.length) && <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full border border-[#faf6ee] bg-primary px-1 text-[9px] font-semibold leading-4 text-white">{wishlist.data!.length}</span>}</Link>
        <Link to="/cart" className="relative grid size-8 place-items-center rounded-full border border-[#d6c7b2] bg-[#faf6ee] text-foreground transition-all duration-200 hover:border-primary hover:bg-primary hover:text-white sm:size-10" aria-label={`Giỏ hàng, ${cartCount} sản phẩm`}><ShoppingBag size={16} className="sm:size-[18px]"/>{cartCount > 0 && <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full border border-[#faf6ee] bg-primary px-1 text-[9px] font-semibold leading-4 text-white">{cartCount}</span>}</Link>
        <div className="relative">
          <button type="button" onClick={() => { setAccountOpen(!accountOpen); setMenuOpen(false) }} className="grid size-8 place-items-center rounded-full border border-[#d6c7b2] bg-[#faf6ee] text-foreground transition-all duration-200 hover:border-primary hover:bg-primary hover:text-white sm:size-10" aria-label="Tài khoản" aria-expanded={accountOpen}><UserRound size={16} className="sm:size-[18px]"/></button>
          {accountOpen && <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-56 rounded-xl border border-[#d6c7b2] bg-[#faf6ee] p-2 shadow-[0_20px_40px_-15px_rgba(35,27,21,0.18)]">
            {user ? <><p className="px-3 py-2 text-xs text-muted">Xin chào, {user.fullName}</p><Link to="/account" onClick={closeMenus} className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-subtle"><UserRound size={16}/>Tài khoản</Link><button onClick={() => void logout().then(() => { closeMenus(); navigate('/') })} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-subtle"><LogOut size={16}/>Đăng xuất</button></> : <><Link to="/login" onClick={closeMenus} className="flex min-h-10 items-center rounded-lg px-3 text-sm hover:bg-subtle">Đăng nhập</Link><Link to="/register" onClick={closeMenus} className="flex min-h-10 items-center rounded-lg px-3 text-sm hover:bg-subtle">Đăng ký</Link></>}
          </div>}
        </div>
      </div>
    </div>
    <form onSubmit={submitSearch} role="search" className="flex items-center gap-2 border-t border-border/70 px-4 py-2 xl:hidden"><div className="flex min-h-10 w-full items-center gap-2 rounded-full border border-[#d6c7b2] bg-[#e7dcc8] px-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10"><Search size={16} className="shrink-0 text-muted" aria-hidden="true"/><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Tìm sách hoặc tác giả" placeholder="Tìm sách, tác giả..." className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted"/><button type="submit" className="min-h-9 rounded-full px-3 text-xs font-semibold text-primary transition-colors hover:bg-[#faf6ee]">Tìm</button></div></form>
    {mobileOpen && <nav className="border-t border-border bg-[#faf6ee] px-5 py-4 lg:hidden" aria-label="Điều hướng chính trên thiết bị nhỏ"><div className="grid grid-cols-2 gap-x-5"><NavLink to="/" end onClick={closeMenus} className={navClass}>Trang chủ</NavLink><NavLink to="/about" onClick={closeMenus} className={navClass}>Giới thiệu</NavLink><NavLink to="/contact" onClick={closeMenus} className={navClass}>Liên hệ</NavLink><NavLink to="/editorial" onClick={closeMenus} className={navClass}>Góc biên tập</NavLink><NavLink to="/books" onClick={closeMenus} className={navClass}>Tất cả sách</NavLink></div><p className="mb-2 mt-4 border-t border-border pt-4 text-[10px] font-semibold uppercase tracking-[.18em] text-muted">Thể loại</p><div className="grid gap-1">{collections.map((category) => <Link key={category.slug} to={`/books?category=${category.slug}`} onClick={closeMenus} className="min-h-10 py-2 text-sm hover:text-primary">{category.name}</Link>)}</div><Link to="/books" onClick={closeMenus} className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary">Xem tất cả tủ sách <ArrowRight size={15}/></Link></nav>}
  </header>
}

export function SiteFooter() {
  const settings = usePublicSettings().data
  const exploreLinks = [
    { to: '/about', label: 'Về chúng tôi' },
    { to: '/contact', label: 'Liên hệ' },
    { to: '/editorial', label: 'Góc biên tập' },
    { to: '/books', label: 'Tất cả sách' },
  ]
  const policyLinks = [
    { to: '/shipping-policy', label: 'Chính sách vận chuyển' },
    { to: '/return-policy', label: 'Chính sách đổi trả' },
    { to: '/terms', label: 'Điều khoản dịch vụ' },
  ]
  const footerLinkClass = 'min-h-8 w-fit text-sm text-[#d6c7b2] transition-colors duration-200 hover:text-[#f2eadc] hover:underline hover:underline-offset-4'

  return <footer className="mt-24 border-t border-[#3d3026] bg-[#231b15] text-[#f2eadc]">
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-12 sm:px-8 lg:px-10">
      <div className="grid grid-cols-1 gap-10 pb-10 lg:grid-cols-12">
        <section className="lg:col-span-5" aria-label="Thông tin hiệu sách">
          <Link to="/" className="font-display text-2xl font-semibold tracking-tight text-[#f2eadc]">{settings?.storeName ?? 'Hiệu Sách Văn Chương'}</Link>
          <p className="mt-3 max-w-md text-sm leading-6 text-[#d6c7b2]">Một nơi chốn dành cho những câu chuyện ở lại lâu hơn sau trang cuối.</p>
          <div className="mt-4 grid gap-2 text-xs text-[#d6c7b2]">
            <a className="w-fit transition-colors hover:text-[#b07d3b]" href={`tel:${(settings?.hotline ?? '1900 6868').replace(/[^+\d]/g, '')}`}>Hotline: {settings?.hotline ?? '1900 6868'}</a>
            <a className="w-fit transition-colors hover:text-[#b07d3b]" href={`mailto:${settings?.email ?? 'hotro@hieusachvanchuong.vn'}`}>Email: {settings?.email ?? 'hotro@hieusachvanchuong.vn'}</a>
            <p>Địa chỉ: {settings?.address ?? 'Hà Nội, Việt Nam'}</p>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 lg:col-span-7">
          <nav aria-label="Khám phá">
            <h2 className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-[#d6c7b2]">Khám phá</h2>
            <div className="flex flex-col gap-2.5">{exploreLinks.map((link) => <Link key={link.to} to={link.to} className={footerLinkClass}>{link.label}</Link>)}</div>
          </nav>

          <nav aria-label="Hỗ trợ và chính sách">
            <h2 className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-[#d6c7b2]">Hỗ trợ &amp; Chính sách</h2>
            <div className="flex flex-col gap-2.5">{policyLinks.map((link) => <Link key={link.to} to={link.to} className={footerLinkClass}>{link.label}</Link>)}</div>
          </nav>

          <section aria-label="Mạng xã hội">
            <h2 className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-[#d6c7b2]">Kết nối với chúng tôi</h2>
            <div className="flex items-center gap-2">
              {SOCIAL_LINKS.map((item) => <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label} title={item.label} className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-[#d6c7b2] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#b07d3b] hover:bg-[#9a4608] hover:text-[#fff8f0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b07d3b]"><SocialIcon name={item.icon}/></a>)}
            </div>
            <p className="mt-4 text-xs leading-5 text-[#d6c7b2]">Giờ mở cửa: 08:00 – 21:00 mỗi ngày</p>
          </section>
        </div>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-center text-xs text-white/60 sm:flex-row sm:text-left">
        <p>© 2026 {settings?.storeName ?? 'Hiệu Sách Văn Chương'}. Bảo lưu mọi quyền.</p>
        <p>Sách bản quyền chính hãng · Giao hàng toàn quốc</p>
      </div>
    </div>
  </footer>
}
