import sharp from 'sharp'

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp'])
const MIN_WIDTH = 200
const MIN_HEIGHT = 120

function hasValidMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return false
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  if (isJpeg) {
    return true
  }

  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  if (isPng) {
    return true
  }

  const isWebp =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50

  return isWebp
}

async function validateSingleFile(file, label) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    return `${label} image is missing or empty.`
  }

  if (!hasValidMagicBytes(file.buffer)) {
    return `${label} file content does not match a valid JPG, PNG, or WEBP image.`
  }

  try {
    const metadata = await sharp(file.buffer, { failOn: 'error' }).metadata()
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
      return `${label} image format is not supported.`
    }

    const width = metadata.width ?? 0
    const height = metadata.height ?? 0
    if (width < MIN_WIDTH || height < MIN_HEIGHT) {
      return `${label} image resolution (${width}x${height}) is too small. Minimum is ${MIN_WIDTH}x${MIN_HEIGHT}px.`
    }

    return null
  } catch {
    return `${label} image appears to be corrupted or unreadable.`
  }
}

export async function validateImageBuffers(req, res, next) {
  const files = req.files
  const frontFile = files?.front?.[0]
  const backFile = files?.back?.[0]

  if (!frontFile || !backFile) {
    res.status(400).json({
      status: false,
      message: 'Both Aadhaar front and back images are required.',
    })
    return
  }

  const frontError = await validateSingleFile(frontFile, 'Aadhaar Front')
  if (frontError) {
    res.status(400).json({ status: false, message: frontError })
    return
  }

  const backError = await validateSingleFile(backFile, 'Aadhaar Back')
  if (backError) {
    res.status(400).json({ status: false, message: backError })
    return
  }

  next()
}
