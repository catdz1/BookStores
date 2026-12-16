import { useEffect, useRef, useState } from 'react'
import { Check, LoaderCircle, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/button'
import { authApi } from '../api'
import { getApiErrorMessage } from '../../lib/api-client'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const verificationRequest = useRef<Promise<unknown> | null>(null)
  const [state, setState] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error')
  const [message, setMessage] = useState(token ? '' : 'Liên kết xác minh không hợp lệ hoặc thiếu mã xác minh.')

  useEffect(() => {
    if (!token) return
    let active = true
    verificationRequest.current ??= authApi.verifyEmail(token)
    void verificationRequest.current.then(() => {
      if (active) setState('success')
    }).catch((error: unknown) => {
      if (active) {
        setState('error')
        setMessage(getApiErrorMessage(error, 'Không thể xác minh email. Vui lòng thử đăng nhập và gửi lại liên kết.'))
      }
    })
    return () => { active = false }
  }, [token])

  return <main className="mx-auto grid min-h-[65vh] max-w-xl place-items-center px-5 py-12 text-center"><section className="w-full rounded-2xl border border-border bg-card p-7 sm:p-10">
    <span className="mx-auto grid size-12 place-items-center rounded-full border border-border bg-subtle text-primary">
      {state === 'loading' ? <LoaderCircle size={22} className="animate-spin"/> : state === 'success' ? <Check size={22}/> : <X size={22}/>}
    </span>
    <h1 className="mt-5 font-display text-3xl">{state === 'loading' ? 'Đang xác minh email' : state === 'success' ? 'Email đã được xác minh' : 'Không thể xác minh email'}</h1>
    <p role={state === 'error' ? 'alert' : 'status'} className="mt-3 text-sm leading-6 text-muted">{state === 'loading' ? 'Vui lòng chờ trong giây lát.' : state === 'success' ? 'Địa chỉ email của bạn đã được xác minh. Hãy đăng nhập lại để tiếp tục sử dụng tài khoản.' : message}</p>
    {state !== 'loading' && <Button asChild className="mt-6"><Link to="/login">Đến trang đăng nhập</Link></Button>}
  </section></main>
}
