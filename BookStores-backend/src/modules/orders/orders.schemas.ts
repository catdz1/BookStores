import { PaymentMethod } from '../../generated/prisma/client.js'
import { z } from 'zod'

export const checkoutSchema = z.object({
  paymentMethod: z.nativeEnum(PaymentMethod),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  province: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  ward: z.string().trim().min(1).max(100),
  street: z.string().trim().min(3).max(200),
  promotionCode: z.string().trim().max(40).optional().nullable(),
  customerNote: z.string().trim().max(1000).optional().nullable(),
})

export const orderStatusSchema = z.object({ status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']) })
