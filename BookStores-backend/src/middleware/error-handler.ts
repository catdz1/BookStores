import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { HttpError } from '../lib/http-error.js'
import { env } from '../config/env.js'
import { Prisma } from '../generated/prisma/client.js'

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  void next
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu gửi lên chưa hợp lệ.',
      issues: error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
    })
    return
  }
  if (error instanceof HttpError) {
    res.status(error.statusCode).json({ success: false, code: error.code, message: error.message, ...(error.details ?? {}) })
    return
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const statusCode = error.code === 'P2002' ? 409 : error.code === 'P2025' ? 404 : 400
    const message = error.code === 'P2002' ? 'Thông tin đã tồn tại.' : error.code === 'P2025' ? 'Không tìm thấy tài nguyên.' : 'Không thể xử lý yêu cầu dữ liệu.'
    res.status(statusCode).json({ success: false, code: error.code, message })
    return
  }
  if (error && typeof error === 'object' && 'name' in error && error.name === 'MulterError') {
    const tooLarge = 'code' in error && error.code === 'LIMIT_FILE_SIZE'
    res.status(tooLarge ? 413 : 400).json({ success: false, code: tooLarge ? 'FILE_TOO_LARGE' : 'INVALID_UPLOAD', message: tooLarge ? 'Ảnh tải lên không được vượt quá 5 MB.' : 'Tệp tải lên không hợp lệ.' })
    return
  }

  console.error('Unhandled request error', error)
  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: env.NODE_ENV === 'production' ? 'Đã xảy ra lỗi hệ thống.' : error instanceof Error ? error.message : 'Unknown error',
  })
}
