import { randomUUID } from 'node:crypto'
import { v2 as cloudinary } from 'cloudinary'
import { env, hasCloudinaryConfig } from '../config/env.js'
import { HttpError } from '../lib/http-error.js'

export function uploadBookCover(buffer: Buffer) {
  if (!hasCloudinaryConfig()) throw new HttpError(503, 'Tải ảnh chưa được cấu hình.', 'UPLOAD_NOT_CONFIGURED')
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true })
  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: 'bookstores/covers', public_id: randomUUID(), resource_type: 'image', allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'avif'], transformation: [{ width: 1200, height: 1600, crop: 'limit', quality: 'auto', fetch_format: 'auto' }] }, (error, result) => {
      if (error || !result) return reject(new HttpError(502, 'Không thể tải ảnh lên dịch vụ lưu trữ.', 'UPLOAD_FAILED'))
      resolve({ url: result.secure_url, publicId: result.public_id })
    })
    stream.end(buffer)
  })
}
