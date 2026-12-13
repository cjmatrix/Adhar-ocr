import { Router } from 'express'
import { uploadAadhaarImages } from '../middleware/uploadMiddleware.js'
import { validateImageBuffers } from '../middleware/validateImageBuffers.js'
import { parseAadhaarOcrText } from '../services/aadhaarParser.js'
import { extractTextFromPair } from '../services/ocrService.js'
import { preprocessForOcr } from '../services/preprocessService.js'

const aadhaarRouter = Router()

aadhaarRouter.post(
  '/ocr',
  uploadAadhaarImages,
  validateImageBuffers,
  async (req, res, next) => {
    try {
      const frontFile = req.files.front[0]
      const backFile = req.files.back[0]

      const [processedFront, processedBack] = await Promise.all([
        preprocessForOcr(frontFile.buffer),
        preprocessForOcr(backFile.buffer),
      ])

      const { frontText, backText } = await extractTextFromPair(
        processedFront,
        processedBack,
      )

      if (!frontText.trim() && !backText.trim()) {
        res.status(422).json({
          status: false,
          message:
            'No readable text could be detected. Please upload clearer Aadhaar front and back images.',
        })
        return
      }

      const parsedData = parseAadhaarOcrText(frontText, backText)

      const hasCoreFields = Boolean(
        parsedData.UID ||
          parsedData.Name ||
          parsedData.DOB ||
          parsedData.address ||
          parsedData.pincode,
      )

      if (!hasCoreFields) {
        res.status(422).json({
          status: false,
          data: parsedData,
          message:
            'Could not extract Aadhaar details from the provided images. Please ensure both sides are clear and well-lit.',
        })
        return
      }

      res.status(200).json({
        status: true,
        data: parsedData,
        message: 'Parsing Successfull',
      })
    } catch (err) {
      next(err)
    }
  },
)

export default aadhaarRouter
