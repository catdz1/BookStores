import { Resend } from 'resend'
import { env } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

function client() {
  if (!env.RESEND_API_KEY) return null
  return new Resend(env.RESEND_API_KEY)
}

export async function sendPasswordResetEmail(email: string, fullName: string, token: string) {
  const resend = client()
  if (!resend) {
    if (env.NODE_ENV === 'production') throw new HttpError(503, 'Dịch vụ gửi email chưa được cấu hình.', 'EMAIL_NOT_CONFIGURED')
    console.info(`Password reset requested for ${email}, but RESEND_API_KEY is not configured.`)
    return
  }
  const resetUrl = new URL('/reset-password', env.FRONTEND_URL)
  resetUrl.searchParams.set('token', token)
  const result = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: 'Đặt lại mật khẩu BookStores',
    html: `<p>Xin chào ${escapeHtml(fullName)},</p><p>Nhấn vào liên kết dưới đây để đặt lại mật khẩu. Liên kết có hiệu lực trong 30 phút.</p><p><a href="${resetUrl.toString()}">Đặt lại mật khẩu</a></p><p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`,
  })
  if (result.error) throw new Error(`Password reset email delivery failed: ${result.error.message}`)
}

export async function sendOrderEmail(email: string, orderNumber: string, totalVnd: number) {
  const resend = client()
  if (!resend) return
  const result = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: `BookStores đã nhận đơn ${orderNumber}`,
    html: `<p>Cảm ơn bạn đã đặt sách tại BookStores.</p><p>Mã đơn: <strong>${escapeHtml(orderNumber)}</strong></p><p>Tổng thanh toán: ${new Intl.NumberFormat('vi-VN').format(totalVnd)} ₫</p>`,
  })
  if (result.error) throw new Error(`Order confirmation email delivery failed: ${result.error.message}`)
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character)
}
