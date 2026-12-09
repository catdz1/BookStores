import type { Book } from '../../types'
import { BookCoverImage } from './book-cover-image'

export function BookCover({ book, className = '' }: { book: Pick<Book, 'id' | 'title' | 'author' | 'coverUrl'> & { category: { name: string } }; className?: string }) {
  return <BookCoverImage src={book.coverUrl} title={book.title} author={book.author} className={className}/>
}
