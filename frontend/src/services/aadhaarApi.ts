import axios from 'axios'
import type { AadhaarApiResponse } from '../types/aadhaar'
import { sanitizeFileName } from '../utils/imageValidation'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000'

const OCR_ENDPOINT =
  import.meta.env.VITE_OCR_ENDPOINT?.trim() || '/api/aadhaar/ocr'

const aadhaarClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
})

export class AadhaarApiError extends Error {
  payload?: Partial<AadhaarApiResponse>
  statusCode?: number

  constructor(
    message: string,
    payload?: Partial<AadhaarApiResponse>,
    statusCode?: number,
  ) {
    super(message)
    this.name = 'AadhaarApiError'
    this.payload = payload
    this.statusCode = statusCode
  }
}

function buildAxiosApiError(error: unknown): AadhaarApiError {
  if (error instanceof AadhaarApiError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return new AadhaarApiError('OCR request was cancelled.')
    }
    if (error.code === 'ECONNABORTED') {
      return new AadhaarApiError(
        'Request timed out while processing the Aadhaar images. Please try again.',
      )
    }
    if (!error.response) {
      return new AadhaarApiError(
        'Unable to reach the OCR server. Make sure the backend server is running.',
      )
    }

    const payload = error.response.data as Partial<AadhaarApiResponse> | undefined
    const statusCode = error.response.status

    if (payload && typeof payload === 'object') {
      if (typeof payload.message === 'string' && payload.message.trim()) {
        return new AadhaarApiError(payload.message, payload, statusCode)
      }
      if (typeof payload.error === 'string' && payload.error.trim()) {
        return new AadhaarApiError(payload.error, payload, statusCode)
      }
    }

    return new AadhaarApiError(
      `Server returned status ${statusCode}.`,
      payload,
      statusCode,
    )
  }

  if (error instanceof Error && error.message.trim()) {
    return new AadhaarApiError(error.message)
  }

  return new AadhaarApiError('An unexpected error occurred during OCR processing.')
}

export async function parseAadhaarImages(
  frontFile: File,
  backFile: File,
  onUploadProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<AadhaarApiResponse> {
  const formData = new FormData()
  formData.append('front', frontFile, sanitizeFileName(frontFile.name))
  formData.append('back', backFile, sanitizeFileName(backFile.name))

  try {
    const response = await aadhaarClient.post<AadhaarApiResponse>(
      OCR_ENDPOINT,
      formData,
      {
        signal,
        onUploadProgress: (progressEvent) => {
          if (!onUploadProgress || !progressEvent.total) {
            return
          }
          const percent = Math.min(
            100,
            Math.round((progressEvent.loaded * 100) / progressEvent.total),
          )
          onUploadProgress(percent)
        },
      },
    )

    const body = response.data
    if (!body || typeof body !== 'object') {
      throw new AadhaarApiError(
        'Received an invalid response format from the server.',
      )
    }

    if (body.status === false) {
      throw new AadhaarApiError(
        body.message || body.error || 'Aadhaar OCR parsing failed.',
        body,
        response.status,
      )
    }

    return body
  } catch (error) {
    throw buildAxiosApiError(error)
  }
}
