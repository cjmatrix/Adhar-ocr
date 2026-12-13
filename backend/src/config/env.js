import dotenv from 'dotenv'

dotenv.config()

function parsePositiveInt(rawValue, fallback) {
  const parsed = Number.parseInt(rawValue ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const env = {
  port: parsePositiveInt(process.env.PORT, 5000),
  frontendOrigin: process.env.FRONTEND_ORIGIN?.trim() || 'http://localhost:5173',
  maxFileSizeBytes: parsePositiveInt(
    process.env.MAX_FILE_SIZE_BYTES,
    5 * 1024 * 1024,
  ),
  rateLimitWindowMs: parsePositiveInt(
    process.env.RATE_LIMIT_WINDOW_MS,
    15 * 60 * 1000,
  ),
  rateLimitMaxRequests: parsePositiveInt(
    process.env.RATE_LIMIT_MAX_REQUESTS,
    30,
  ),
}
