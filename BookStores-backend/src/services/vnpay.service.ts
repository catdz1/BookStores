import { createHmac, timingSafeEqual } from 'node:crypto'
import { env, hasVnpayConfig } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

type VnpayParams = Record<string, string>
type VnpayQuery = Record<string, unknown>

function encodeValue(value: string) {
  return encodeURIComponent(value).replace(/%20/g, '+')
}

function sortedQuery(params: VnpayParams) {
  return Object.keys(params).sort((a, b) => a < b ? -1 : a > b ? 1 : 0).map((key) => `${key}=${encodeValue(params[key]!)}`).join('&')
}

export function formatVnpayDate(date: Date) {
  const vietnamTime = new Date(date.getTime() + 7 * 60 * 60 * 1000)
  return `${vietnamTime.getUTCFullYear()}${String(vietnamTime.getUTCMonth() + 1).padStart(2, '0')}${String(vietnamTime.getUTCDate()).padStart(2, '0')}${String(vietnamTime.getUTCHours()).padStart(2, '0')}${String(vietnamTime.getUTCMinutes()).padStart(2, '0')}${String(vietnamTime.getUTCSeconds()).padStart(2, '0')}`
}

export function vnpayExpireDate(now: Date) {
  return formatVnpayDate(new Date(now.getTime() + 15 * 60_000))
}

function normalizeIp(ip: string) {
  const first = ip.split(',')[0]?.trim() || '127.0.0.1'
  if (first === '::1' || first === '::ffff:127.0.0.1') return '127.0.0.1'
  return first.replace(/^::ffff:/, '')
}

export function buildVnpayPaymentUrl(input: { orderNumber: string; totalVnd: number; ipAddress: string; now?: Date }) {
  if (!hasVnpayConfig()) throw new HttpError(503, 'Thanh toán VNPay chưa được cấu hình.', 'VNPAY_NOT_CONFIGURED')
  if (!Number.isSafeInteger(input.totalVnd) || input.totalVnd <= 0 || !Number.isSafeInteger(input.totalVnd * 100)) throw new HttpError(400, 'Số tiền không hợp lệ cho thanh toán VNPay.', 'INVALID_PAYMENT_AMOUNT')
  const now = input.now ?? new Date()
  const params: VnpayParams = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: env.VNPAY_TMN_CODE!,
    vnp_Amount: String(Math.round(input.totalVnd * 100)),
    vnp_CurrCode: 'VND',
    vnp_TxnRef: input.orderNumber,
    vnp_OrderInfo: `Thanh toan don hang ${input.orderNumber}`,
    vnp_OrderType: 'other',
    vnp_Locale: 'vn',
    vnp_ReturnUrl: env.VNPAY_RETURN_URL,
    vnp_IpAddr: normalizeIp(input.ipAddress),
    vnp_CreateDate: formatVnpayDate(now),
    vnp_ExpireDate: vnpayExpireDate(now),
  }
  const query = sortedQuery(params)
  const secureHash = createHmac('sha512', env.VNPAY_HASH_SECRET!).update(query, 'utf8').digest('hex')
  return `${env.VNPAY_URL}?${query}&vnp_SecureHash=${secureHash}`
}

export function verifyVnpaySignature(query: VnpayQuery) {
  if (!hasVnpayConfig()) return false
  const secureHash = query.vnp_SecureHash
  if (typeof secureHash !== 'string' || !/^[a-f\d]{128}$/i.test(secureHash)) return false
  const params: VnpayParams = {}
  for (const [key, value] of Object.entries(query)) {
    if (key === 'vnp_SecureHash' || key === 'vnp_SecureHashType') continue
    if (typeof value !== 'string') return false
    params[key] = value
  }
  const expected = createHmac('sha512', env.VNPAY_HASH_SECRET!).update(sortedQuery(params), 'utf8').digest()
  const received = Buffer.from(secureHash, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

export function hasVnpayConfiguration() {
  return hasVnpayConfig()
}
