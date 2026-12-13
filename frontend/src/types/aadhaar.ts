export type AadhaarSide = 'front' | 'back'

export interface ImageFileState {
  file: File
  previewUrl: string
  width: number
  height: number
  sanitizedName: string
}

export interface AadhaarParsedData {
  Name?: string
  DOB?: string
  Gender?: string
  UID?: string
  address?: string
  pincode?: string
  age_band?: string
  maskedMobileNumber?: string
  isUidSame?: string
}

export interface AadhaarApiResponse {
  status: boolean
  data?: AadhaarParsedData
  message: string
  error?: string
}

export interface ValidationResult {
  valid: boolean
  error?: string
  width?: number
  height?: number
  sanitizedName?: string
}
