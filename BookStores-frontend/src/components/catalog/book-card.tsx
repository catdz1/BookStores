import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { ArrowUpRight, Heart, ShoppingBag, ShoppingCart } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../ui/button'
import { BookCover } from '../ui/book-cover'
import type { Book } from '../../types'
import { effectiveBookPrice, money } from '../../types'
import { useAddToCart } from '../../features/cart/use-add-to-cart'
import { useGuestCart } from '../../features/cart/cart-store'
import { RatingSummary } from './rating-summary'
import { useAuth } from '../../features/auth/auth-context'
import { cartApi, wishlistApi } from '../../features/api'
import { getApiErrorMessage } from '../../lib/api-client'

export function BookCard({ book }: { book: Book }) {
  const { addAsync, isPending, isError } = useAddToCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [justAdded, setJustAdded] = useState(false)
  const [isOrdering, setIsOrdering] = useState(false)
  const [actionMessage, setActionMessage] = useState<{ text: string; tone: 'error' | 'info' | 'success'; requiresLogin?: boolean } | null>(null)
  const wishlist = useQuery({ queryKey: ['wishlist'], queryFn: wishlistApi.list, enabled: Boolean(user), retry: false })
  const toggleWishlist = useMutation({
    mutationFn: () => wishlistApi.toggle(book.id),
    onMutate: () => setActionMessage(null),
    onSuccess: async () => { setActionMessage({ text: 'Đã cập nhật sách yêu thích.', tone: 'success' }); await client.invalidateQueries({ queryKey: ['wishlist'] }) },
    onError: (error) => setActionMessage({ text: getApiErrorMessage(error, 'Chưa thể cập nhật sách yêu thích. Vui lòng thử lại.'), tone: 'error' }),
  })
  const isSaved = Boolean(wishlist.data?.some((item) => item.bookId === book.id))
  const salePrice = effectiveBookPrice(book)
  const discounted = salePrice < book.priceVnd
  const discountPercent = discounted ? Math.round((1 - salePrice / book.priceVnd) * 100) : 0

  useEffect(() => {
    if (!justAdded) return
    const timeout = window.setTimeout(() => setJustAdded(false), 1400)
    return () => window.clearTimeout(timeout)
  }, [justAdded])

  useEffect(() => {
    if (!actionMessage) return
    const timeout = window.setTimeout(() => setActionMessage(null), 4000)
    return () => window.clearTimeout(timeout)
  }, [actionMessage])

  const addToCart = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setActionMessage(null)
    setJustAdded(false)
    void addAsync(book).then(() => setJustAdded(true)).catch((error) => setActionMessage({ text: getApiErrorMessage(error, 'Chưa thể thêm sách vào giỏ. Vui lòng thử lại.'), tone: 'error' }))
  }

  const orderNow = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (book.stock < 1 || isOrdering || isPending) return
    setActionMessage(null)
    setIsOrdering(true)
    try {
      const quantityLimit = Math.min(book.stock, 50)
      if (user) {
        const cart = await cartApi.get()
        const currentQuantity = cart.items.find((item) => item.bookId === book.id)?.quantity ?? 0
        const nextQuantity = currentQuantity > 0 ? Math.min(currentQuantity, quantityLimit) : 1
        const updatedCart = nextQuantity === currentQuantity ? cart : await cartApi.setQuantity(book.id, nextQuantity)
        client.setQueryData(['cart'], updatedCart)
      } else {
        const guestCart = useGuestCart.getState()
        const currentQuantity = guestCart.items[book.id]?.quantity ?? 0
        if (currentQuantity === 0) guestCart.add(book, 1)
        else if (currentQuantity > quantityLimit) guestCart.setQuantity(book.id, quantityLimit)
      }
      navigate('/checkout')
    } catch (error) {
      setActionMessage({ text: getApiErrorMessage(error, 'Chưa thể chuẩn bị đơn hàng. Vui lòng thử lại.'), tone: 'error' })
    } finally {
      setIsOrdering(false)
    }
  }

  const toggleFavorite = () => {
    if (!user) {
      setActionMessage({ text: 'Đăng nhập để lưu sách yêu thích.', tone: 'info', requiresLogin: true })
      return
    }
    toggleWishlist.mutate()
  }

  return <article className="group flex min-w-0 flex-col rounded-xl border border-[#d6c7b2] bg-card p-3 transition-all duration-300 hover:-translate-y-1 hover:border-[#9a4608]/45 hover:shadow-[0_14px_30px_-18px_rgba(68,39,19,.28)] sm:p-4">
    <Link to={`/books/${book.slug}`} className="block" aria-label={`Xem sách ${book.title}`}>
      <div className="relative mb-3 flex justify-center rounded-lg bg-gradient-to-br from-card to-[#f5ede0] px-3 py-5 sm:p-5">
        <div className="book-cover-3d mx-auto w-full max-w-48"><BookCover book={book}/></div>
        <span className="absolute left-2.5 top-2.5 max-w-[68%] truncate rounded-full border border-[#d6c7b2] bg-card/95 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[.08em] text-primary backdrop-blur">{book.category.name}</span>
        {(discounted || book.soldCount && book.soldCount > 0 || book.featured) && <span className="absolute right-2.5 top-2.5 rounded-full bg-[#9a4608] px-2.5 py-1 text-[9px] font-bold text-white shadow-sm">{discounted ? `−${discountPercent}%` : book.soldCount ? 'Bán chạy' : 'Nổi bật'}</span>}
        <ArrowUpRight className="absolute bottom-3 right-3 rounded-full bg-card/95 p-2 text-foreground opacity-0 shadow-sm transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" size={34} aria-hidden="true"/>
      </div>
    </Link>
    <div className="flex flex-1 flex-col">
      <p className="text-[11px] font-medium text-muted">{book.author}</p>
      <Link to={`/books/${book.slug}`} className="mt-1 line-clamp-2 min-h-12 font-display text-[15px] font-semibold leading-snug transition-colors hover:text-primary sm:text-base">{book.title}</Link>
      <div className="mt-1"><RatingSummary rating={book.averageRating ?? 0} count={book.reviewCount ?? 0} compact/></div>
      <div className="mt-2 flex min-h-8 flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg bg-[#e7dcc8] px-2.5 py-1.5">
        <span className="text-base font-bold text-[#9a4608]">{money(salePrice)}</span>
        {discounted && <span className="text-[11px] text-muted line-through">{money(book.priceVnd)}</span>}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${book.stock > 0 ? 'bg-[#edf4ed] text-emerald-900' : 'bg-red-50 text-red-800'}`}>{book.stock > 0 ? `Còn ${book.stock} cuốn` : 'Tạm hết hàng'}</span>
        <button type="button" onClick={toggleFavorite} disabled={toggleWishlist.isPending} aria-label={isSaved ? `Bỏ ${book.title} khỏi yêu thích` : `Thêm ${book.title} vào yêu thích`} aria-pressed={isSaved} className={`grid size-10 shrink-0 place-items-center rounded-full border border-[#d6c7b2] bg-card transition-all duration-200 hover:border-[#9a4608]/50 hover:bg-[#9a4608] hover:text-white active:scale-[0.96] disabled:opacity-50 ${isSaved ? 'border-primary bg-primary text-white' : 'text-muted'}`}><Heart size={17} className={isSaved ? 'fill-current' : ''}/></button>
      </div>
      {actionMessage && <p className={`mt-3 text-xs leading-5 ${actionMessage.tone === 'error' ? 'text-red-800' : actionMessage.tone === 'success' ? 'text-emerald-800' : 'text-[#5c4d3c]'}`} aria-live="polite">{actionMessage.text}{actionMessage.requiresLogin && <> <Link to="/login" className="font-semibold text-[#9a4608] underline underline-offset-2" onClick={() => setActionMessage(null)}>Đăng nhập</Link></>}</p>}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Button type="button" variant={justAdded ? 'secondary' : 'outline'} size="small" className={`h-10 min-h-10 w-full rounded-full px-2 text-xs whitespace-nowrap transition-all sm:text-[13px] ${justAdded ? 'border-[#9a4608]/30 bg-[#f7eadf] text-[#7c3605]' : ''}`} disabled={book.stock < 1 || isPending || isOrdering} aria-label={book.stock < 1 ? `${book.title} tạm hết hàng` : `Thêm ${book.title} vào giỏ`} onClick={addToCart}>
          <ShoppingBag size={14}/><span>{book.stock < 1 ? 'Tạm hết hàng' : isPending ? 'Đang thêm…' : justAdded ? 'Đã thêm ✓' : isError ? 'Thử lại' : 'Thêm giỏ'}</span>
        </Button>
        <Button type="button" variant="primary" size="small" className="h-10 min-h-10 w-full rounded-full px-2 text-xs font-medium whitespace-nowrap sm:text-[13px]" disabled={book.stock < 1 || isPending || isOrdering} onClick={orderNow}>
          <ShoppingCart size={14}/><span>{book.stock < 1 ? 'Tạm hết hàng' : isOrdering ? 'Đang xử lý…' : 'Đặt hàng'}</span>
        </Button>
      </div>
    </div>
  </article>
}
