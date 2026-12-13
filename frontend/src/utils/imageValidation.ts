import type { ValidationResult } from '../types/aadhaar'

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
export const MIN_IMAGE_WIDTH = 200
export const MIN_IMAGE_HEIGHT = 120

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

export const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

export const ACCEPTED_FILE_INPUT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'

export function sanitizeFileName(name: string): string {
  const baseName = name.split(/[/\\]/).pop() ?? 'aadhaar-image'
  const cleaned = baseName
    .replace(/[^\w.\-() ]+/g, '_')
    .replace(/^\.+/, '')
    .trim()
  return cleaned.length > 0 ? cleaned.slice(0, 120) : 'aadhaar-image.jpg'
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`
  }
  return `${(kb / 1024).toFixed(2)} MB`
}

export function sanitizeTextValue(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return ''
  }
  return Array.from(String(value), (ch) => {
    const code = ch.charCodeAt(0)
    return code < 32 || code === 127 ? ' ' : ch
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

function getFileExtension(name: string): string {
  const index = name.lastIndexOf('.')
  if (index === -1) {
    return ''
  }
  return name.slice(index).toLowerCase()
}

async function verifyMagicBytes(file: File): Promise<boolean> {
  const buffer = await file.slice(0, 12).arrayBuffer()
  const bytes = new Uint8Array(buffer)

  if (bytes.length < 4) {
    return false
  }

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (isJpeg) {
    return true
  }

  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  if (isPng) {
    return true
  }

  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  return isWebp
}

function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Image cannot be decoded or is corrupted.'))
    }

    image.src = objectUrl
  })
}

export async function validateAadhaarImage(
  file: File | null | undefined,
): Promise<ValidationResult> {
  if (!file) {
    return { valid: false, error: 'No image file was selected.' }
  }

  if (file.size === 0) {
    return { valid: false, error: 'The selected file is empty (0 bytes).' }
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the 5 MB limit.`,
    }
  }

  const extension = getFileExtension(file.name)
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return {
      valid: false,
      error: 'Unsupported file extension. Upload a JPG, JPEG, PNG, or WEBP image.',
    }
  }

  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      valid: false,
      error: 'Invalid file type. Only JPEG, PNG, and WEBP images are allowed.',
    }
  }

  const hasValidSignature = await verifyMagicBytes(file)
  if (!hasValidSignature) {
    return {
      valid: false,
      error: 'File content does not match a valid JPG, PNG, or WEBP image.',
    }
  }

  try {
    const { width, height } = await readImageDimensions(file)
    if (width < MIN_IMAGE_WIDTH || height < MIN_IMAGE_HEIGHT) {
      return {
        valid: false,
        error: `Image resolution (${width}x${height}) is too small. Minimum required is ${MIN_IMAGE_WIDTH}x${MIN_IMAGE_HEIGHT}px.`,
      }
    }

    return {
      valid: true,
      width,
      height,
      sanitizedName: sanitizeFileName(file.name),
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to read image dimensions.'
    return { valid: false, error: message }
  }
}
