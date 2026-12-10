import { Router } from 'express'
import multer from 'multer'
import { requireAdmin, verifyToken } from '../../middleware/verify-token.js'
import { uploadBookCover } from '../../services/cloudinary.service.js'
import { HttpError } from '../../lib/http-error.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.mimetype)) return callback(new HttpError(400, 'Chỉ chấp nhận ảnh JPEG, PNG, WebP hoặc AVIF.', 'UNSUPPORTED_IMAGE_TYPE'))
    callback(null, true)
  },
})

router.post('/book-cover', verifyToken, requireAdmin, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, code: 'FILE_REQUIRED', message: 'Vui lòng chọn ảnh bìa.' })
  const asset = await uploadBookCover(req.file.buffer)
  res.status(201).json({ success: true, data: { coverUrl: asset.url, cloudinaryId: asset.publicId } })
})

export default router
