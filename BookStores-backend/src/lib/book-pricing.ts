export type BookPrice = { priceVnd: number; salePrice?: number | null }

export function effectiveBookPrice(book: BookPrice) {
  return book.salePrice != null && book.salePrice > 0 && book.salePrice < book.priceVnd
    ? book.salePrice
    : book.priceVnd
}
