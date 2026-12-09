import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('min-h-11 w-full rounded-xl border border-[#d6c7b2] bg-card px-4 text-sm text-foreground placeholder:text-muted transition-shadow focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15', className)} {...props} />
}
