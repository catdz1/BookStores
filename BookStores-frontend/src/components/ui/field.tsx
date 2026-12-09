import type { ReactNode } from 'react'

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string; hint?: string; children: ReactNode }) {
  return <div className="space-y-2"><label htmlFor={htmlFor} className="block text-sm font-medium">{label}</label>{children}{hint && !error && <p className="text-xs text-muted">{hint}</p>}{error && <p className="text-xs font-medium text-red-700" role="alert">{error}</p>}</div>
}
