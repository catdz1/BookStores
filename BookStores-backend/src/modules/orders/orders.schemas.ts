import { PaymentMethod } from '../../generated/prisma/client.js'
import { z } from 'zod'
import { isVietnamesePhone, normalizeVietnamesePhone } from '../../lib/vietnam-phone.js'

export const checkoutSchema = z.object({
  paymentMethod: z.nativeEnum(PaymentMethod),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).transform(normalizeVietnamesePhone).refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.'),
  province: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  ward: z.string().trim().min(1).max(100),
  street: z.string().trim().min(3).max(200),
  promotionCode: z.string().trim().max(40).optional().nullable(),
  customerNote: z.string().trim().max(1000).optional().nullable(),
})

export const orderStatusSchema = z.object({ status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']) })
