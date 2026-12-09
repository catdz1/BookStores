import { DiscountType, type Promotion } from '../../generated/prisma/client.js'
import { HttpError } from '../../lib/http-error.js'

export function calculateDiscount(promotion: Promotion, subtotalVnd: number, now = new Date()) {
  if (!promotion.active || promotion.startsAt > now || promotion.endsAt < now) throw new HttpError(400, 'Mã ưu đãi chưa bắt đầu hoặc đã hết hạn.', 'PROMOTION_INACTIVE')
  if (promotion.usageLimit !== null && promotion.usageCount >= promotion.usageLimit) throw new HttpError(400, 'Mã ưu đãi đã hết lượt sử dụng.', 'PROMOTION_EXHAUSTED')
  if (subtotalVnd < promotion.minSubtotalVnd) throw new HttpError(400, `Đơn hàng cần đạt tối thiểu ${promotion.minSubtotalVnd.toLocaleString('vi-VN')} ₫ để dùng mã này.`, 'PROMOTION_MINIMUM')
  const rawDiscount = promotion.type === DiscountType.PERCENT ? Math.floor(subtotalVnd * promotion.value / 100) : promotion.value
  return Math.min(subtotalVnd, promotion.maxDiscountVnd === null ? rawDiscount : Math.min(rawDiscount, promotion.maxDiscountVnd))
}
