import multer from 'multer'
import { env } from '../config/env.js'

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 2,
    fields: 5,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      callback(
        new multer.MulterError(
          'LIMIT_UNEXPECTED_FILE',
          `${file.fieldname}: Only JPEG, PNG, and WEBP images are allowed.`,
        ),
      )
      return
    }
    callback(null, true)
  },
})

const aadhaarFieldsUpload = upload.fields([
  { name: 'front', maxCount: 1 },
  { name: 'back', maxCount: 1 },
])

export function uploadAadhaarImages(req, res, next) {
  aadhaarFieldsUpload(req, res, (err) => {
    if (!err) {
      next()
      return
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        const limitMb = (env.maxFileSizeBytes / (1024 * 1024)).toFixed(0)
        res.status(400).json({
          status: false,
          message: `Uploaded image exceeds the ${limitMb} MB size limit.`,
        })
        return
      }

      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        res.status(400).json({
          status: false,
          message:
            err.field && err.field.includes(':')
              ? err.field
              : 'Unexpected upload field. Please send only front and back image fields.',
        })
        return
      }

      res.status(400).json({
        status: false,
        message: err.message || 'Invalid multipart upload request.',
      })
      return
    }

    next(err)
  })
}
