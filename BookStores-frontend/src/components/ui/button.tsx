import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

const buttonStyles = cva('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-all duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50', {
  variants: {
    variant: {
      primary: 'bg-primary text-primary-foreground shadow-[0_4px_12px_rgba(180,83,9,.12)] hover:bg-primary-hover hover:shadow-[0_7px_18px_rgba(180,83,9,.2)]',
      secondary: 'bg-subtle text-foreground hover:bg-[#d6c7b2]',
      outline: 'border border-[#d6c7b2] bg-card text-foreground hover:border-primary/45 hover:bg-subtle',
      ghost: 'bg-transparent text-foreground hover:bg-subtle',
      danger: 'bg-red-700 text-white hover:bg-red-800',
    },
    size: { default: 'min-h-11', small: 'min-h-9 px-4 text-xs', large: 'min-h-13 px-7 text-base' },
  },
  defaultVariants: { variant: 'primary', size: 'default' },
})

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles> & { asChild?: boolean }

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(buttonStyles({ variant, size }), className)} {...props} />
}
