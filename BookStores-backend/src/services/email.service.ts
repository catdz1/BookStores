import nodemailer from 'nodemailer'
import { env, hasEmailConfig } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

export type EmailPayload = { from: string; to: string; subject: string; html: string }
export type SmtpOptions = { host: string; port: number; secure: boolean; auth: { user: string; pass: string } }
type MailTransport = { sendMail: (payload: EmailPayload) => Promise<unknown> }
type EmailLogger = (label: string, details: { to: string; subject: string }) => void

export function createEmailSender(
  config: { configured: boolean; smtp: SmtpOptions; from: string; production?: boolean },
  createTransport: (options: SmtpOptions) => MailTransport,
  log: EmailLogger = (label, details) => console.info(label, details),
) {
  let transporter: MailTransport | undefined
  return async (payload: Omit<EmailPayload, 'from'> & { from?: string }) => {
    const message: EmailPayload = { ...payload, from: payload.from || config.from }
    if (!config.configured) {
      if (config.production) throw new HttpError(503, 'Dịch vụ gửi email chưa được cấu hình SMTP.', 'EMAIL_NOT_CONFIGURED')
      log('[Email Fallback]', { to: message.to, subject: message.subject })
      return { sent: false, fallback: true }
    }
    try {
      transporter ??= createTransport(config.smtp)
      await transporter.sendMail(message)
      return { sent: true, fallback: false }
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'unknown SMTP error'
      throw new Error(`Gmail SMTP delivery failed: ${detail}`)
    }
  }
}

const sendEmail = createEmailSender({
  configured: hasEmailConfig(),
  production: env.NODE_ENV === 'production',
  smtp: { host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465, auth: { user: env.SMTP_USER || '', pass: env.SMTP_PASS || '' } },
  from: env.EMAIL_FROM,
}, (options) => nodemailer.createTransport(options))

const BRAND = 'Hiệu Sách Văn Chương'
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
type OrderEmailData = {
  orderNumber: string
  recipient: string
  phone: string
  province: string
  district: string
  ward: string
  street: string
  carrierName: string | null
  trackingCode: string | null
  shippingVnd: number
  totalVnd: number
  items: Array<{ titleSnapshot: string; quantity: number; priceVnd: number }>
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character)
}

function emailLayout(content: string) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#faf6f0;color:#2c221e;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf6f0;padding:28px 12px"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e5dacb;border-radius:16px;overflow:hidden"><tr><td style="padding:24px 28px;background:#2c221e;color:#faf6f0"><div style="font-family:Georgia,serif;font-size:22px;font-weight:bold">${BRAND}</div><div style="margin-top:6px;font-size:10px;letter-spacing:2px;color:#d7c8b5">S&Aacute;CH &amp; VĂN CHƯƠNG</div></td></tr><tr><td style="padding:28px">${content}</td></tr><tr><td style="padding:16px 28px;border-top:1px solid #e5dacb;color:#75685d;font-size:12px;line-height:1.6">Cảm ơn bạn đã chọn Hiệu Sách Văn Chương. Nếu cần hỗ trợ, hãy trả lời email này hoặc liên hệ hiệu sách.</td></tr></table></td></tr></table></body></html>`
}

function orderDetails(order: OrderEmailData) {
  const items = order.items.map((item) => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee6dc;font-size:13px">${escapeHtml(item.titleSnapshot)}<br><span style="color:#75685d">${item.quantity} cuốn × ${money.format(item.priceVnd)} / cuốn</span></td><td align="right" style="padding:10px 0;border-bottom:1px solid #eee6dc;font-size:13px;white-space:nowrap">${money.format(item.priceVnd * item.quantity)}</td></tr>`).join('')
  const address = [order.street, order.ward, order.district, order.province].filter(Boolean).map(escapeHtml).join(', ')
  const carrier = order.carrierName ? escapeHtml(order.carrierName) : 'Đang được sắp xếp'
  const tracking = order.trackingCode ? escapeHtml(order.trackingCode) : 'Sẽ được cập nhật khi đơn bắt đầu giao'
  return `<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:26px;color:#2c221e">Đơn hàng đã được xác nhận</h1><p style="margin:0 0 20px;color:#75685d;font-size:14px;line-height:1.7">Cảm ơn bạn đã đặt sách. Hiệu sách đã ghi nhận đơn <strong style="color:#9a3412">${escapeHtml(order.orderNumber)}</strong>.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${items}<tr><td style="padding:12px 0;font-size:13px">Phí vận chuyển</td><td align="right" style="padding:12px 0;font-size:13px">${money.format(order.shippingVnd)}</td></tr><tr><td style="padding:12px 0;border-top:1px solid #e5dacb;font-weight:bold">Tổng thanh toán</td><td align="right" style="padding:12px 0;border-top:1px solid #e5dacb;color:#9a3412;font-size:16px;font-weight:bold">${money.format(order.totalVnd)}</td></tr></table><div style="margin-top:22px;padding:16px;border-radius:12px;background:#faf6f0;font-size:13px;line-height:1.8"><strong>Thông tin giao hàng</strong><br>${escapeHtml(order.recipient)} · ${escapeHtml(order.phone)}<br>${address}<br>Đơn vị vận chuyển: ${carrier}<br>Mã vận đơn: <strong>${tracking}</strong></div>`
}

export async function sendOrderConfirmationEmail(email: string, order: OrderEmailData) {
  try {
    return await sendEmail({ to: email, subject: `${BRAND} · Xác nhận đơn ${order.orderNumber}`, html: emailLayout(orderDetails(order)) })
  } catch (error) {
    console.error('Order confirmation email failed', error)
    return { sent: false, fallback: false }
  }
}

export async function sendOrderShippingEmail(email: string, order: Pick<OrderEmailData, 'orderNumber' | 'recipient' | 'carrierName' | 'trackingCode'>) {
  const carrier = order.carrierName ? escapeHtml(order.carrierName) : 'Đơn vị vận chuyển'
  const tracking = order.trackingCode ? escapeHtml(order.trackingCode) : 'Mã vận đơn đang được cập nhật'
  const content = `<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:26px">Sách của bạn đang trên đường đến</h1><p style="font-size:14px;line-height:1.7;color:#75685d">Đơn <strong style="color:#9a3412">${escapeHtml(order.orderNumber)}</strong> đã được bàn giao cho đơn vị vận chuyển.</p><div style="margin-top:20px;padding:16px;border-radius:12px;background:#faf6f0;font-size:14px;line-height:1.8">Người nhận: ${escapeHtml(order.recipient)}<br>Đơn vị vận chuyển: <strong>${carrier}</strong><br>Mã vận đơn: <strong style="color:#9a3412">${tracking}</strong></div>`
  try {
    return await sendEmail({ to: email, subject: `${BRAND} · Đơn ${order.orderNumber} đang được giao`, html: emailLayout(content) })
  } catch (error) {
    console.error('Order shipping email failed', error)
    return { sent: false, fallback: false }
  }
}

export async function sendPasswordResetEmail(email: string, fullName: string, token: string) {
  const resetUrl = new URL('/reset-password', env.FRONTEND_URL)
  resetUrl.searchParams.set('token', token)
  const content = `<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:26px">Đặt lại mật khẩu</h1><p style="font-size:14px;line-height:1.7;color:#75685d">Xin chào ${escapeHtml(fullName)}, hãy dùng liên kết bên dưới để đặt mật khẩu mới. Liên kết có hiệu lực trong 30 phút.</p><p style="margin:24px 0"><a href="${escapeHtml(resetUrl.toString())}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#9a3412;color:#fff;text-decoration:none;font-size:14px;font-weight:bold">Đặt lại mật khẩu</a></p><p style="font-size:12px;color:#75685d">Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email.</p>`
  return sendEmail({ to: email, subject: `${BRAND} · Đặt lại mật khẩu`, html: emailLayout(content) })
}

export async function sendEmailVerificationEmail(email: string, fullName: string, token: string) {
  const verifyUrl = new URL('/verify-email', env.FRONTEND_URL)
  verifyUrl.searchParams.set('token', token)
  const content = `<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:26px">Xác minh địa chỉ email</h1><p style="font-size:14px;line-height:1.7;color:#75685d">Xin chào ${escapeHtml(fullName)}, vui lòng xác minh địa chỉ email để bảo vệ tài khoản của bạn.</p><p style="margin:24px 0"><a href="${escapeHtml(verifyUrl.toString())}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#9a3412;color:#fff;text-decoration:none;font-size:14px;font-weight:bold">Xác minh email</a></p><p style="font-size:12px;color:#75685d">Liên kết có hiệu lực trong 30 phút. Nếu bạn không tạo tài khoản, hãy bỏ qua email này.</p>`
  try {
    return await sendEmail({ to: email, subject: `${BRAND} · Xác minh địa chỉ email`, html: emailLayout(content) })
  } catch (error) {
    console.error('Email verification delivery failed', error)
    if (error instanceof HttpError && error.code === 'EMAIL_NOT_CONFIGURED') throw error
    throw new HttpError(502, 'Không gửi được email xác minh. Vui lòng thử gửi lại sau.', 'VERIFICATION_EMAIL_FAILED')
  }
}

export async function sendTestEmail(toEmail: string) {
  if (!hasEmailConfig()) throw new HttpError(503, 'Chưa cấu hình SMTP_USER và SMTP_PASS.', 'EMAIL_NOT_CONFIGURED')
  try {
    return await sendEmail({ to: toEmail, subject: `${BRAND} · Email kiểm thử`, html: emailLayout('<h1 style="font-family:Georgia,serif;color:#9a3412">Kết nối Gmail SMTP thành công</h1><p style="font-size:14px;line-height:1.7">Email kiểm thử từ trang quản trị đã được gửi qua Gmail SMTP.</p>') })
  } catch (error) {
    console.error('SMTP test email failed', error)
    throw new HttpError(502, 'Gửi email thử nghiệm thất bại. Hãy kiểm tra địa chỉ Gmail và App Password.', 'EMAIL_DELIVERY_FAILED')
  }
}
