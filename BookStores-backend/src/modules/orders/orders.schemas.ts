import { PaymentMethod } from '../../generated/prisma/client.js'
import { z } from 'zod'
import { isVietnamesePhone, normalizeVietnamesePhone } from '../../lib/vietnam-phone.js'

export const checkoutSchema = z.object({
  paymentMethod: z.nativeEnum(PaymentMethod),
  shippingProvider: z.enum(['GHN', 'LALAMOVE', 'AHAMOVE']).default('GHN'),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).transform(normalizeVietnamesePhone).refine(isVietnamesePhone, 'Số điện thoại Việt Nam không hợp lệ.'),
  province: z.string().trim().min(1).max(100),
  provinceId: z.number().int().positive().nullable().optional(),
  district: z.string().trim().min(1).max(100),
  districtId: z.number().int().positive().nullable().optional(),
  ward: z.string().trim().min(1).max(100),
  wardCode: z.string().trim().min(1).max(24).nullable().optional(),
  street: z.string().trim().min(3).max(200),
  promotionCode: z.string().trim().max(40).optional().nullable(),
  customerNote: z.string().trim().max(1000).optional().nullable(),
})

export const quoteSchema = z.object({ promotionCode: z.string().trim().max(40).optional().nullable(), shippingProvider: z.enum(['GHN', 'LALAMOVE', 'AHAMOVE']).default('GHN'), recipient: z.string().trim().max(120).optional().default(''), phone: z.string().trim().max(24).optional().default(''), province: z.string().trim().max(100).optional().default(''), provinceId: z.number().int().positive().nullable().optional(), district: z.string().trim().max(100).optional().default(''), districtId: z.number().int().positive().nullable().optional(), ward: z.string().trim().max(100).optional().default(''), wardCode: z.string().trim().min(1).max(24).nullable().optional(), street: z.string().trim().max(200).optional().default('') })
export const orderStatusSchema = z.object({ status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']) })
