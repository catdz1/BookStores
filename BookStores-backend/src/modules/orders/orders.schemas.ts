import { PaymentMethod } from '../../generated/prisma/client.js'
import { z } from 'zod'
import { isVietnamesePhone, normalizeVietnamesePhone } from '../../lib/vietnam-phone.js'
import { SHIPPING_CARRIERS } from '../../services/shipping.service.js'

export const checkoutSchema = z.object({
  paymentMethod: z.nativeEnum(PaymentMethod),
  shippingCarrier: z.enum(['SYSTEM_DEFAULT', ...SHIPPING_CARRIERS]).default('SYSTEM_DEFAULT'),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).transform(normalizeVietnamesePhone).refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.'),
  province: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  ward: z.string().trim().min(1).max(100),
  street: z.string().trim().min(3).max(200),
  promotionCode: z.string().trim().max(40).optional().nullable(),
  customerNote: z.string().trim().max(1000).optional().nullable(),
})

export const shippingOptionsQuerySchema = z.object({ province: z.string().trim().min(1).max(100), subtotalVnd: z.coerce.number().int().min(0).max(2_147_483_647) })
export const quoteSchema = z.object({ promotionCode: z.string().trim().max(40).optional().nullable(), province: z.string().trim().max(100).optional().default(''), shippingCarrier: z.enum(['SYSTEM_DEFAULT', ...SHIPPING_CARRIERS]).default('SYSTEM_DEFAULT') })
export const orderStatusSchema = z.object({ status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']) })
