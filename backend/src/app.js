import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { env } from './config/env.js'
import aadhaarRouter from './routes/aadhaarRoutes.js'

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: env.frontendOrigin.split(',').map((origin) => origin.trim()),
    methods: ['GET', 'POST', 'OPTIONS'],
  }),
)
app.use(express.json({ limit: '100kb' }))

const ocrLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMaxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: false,
    message: 'Too many OCR requests. Please wait a few minutes and try again.',
  },
})

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: true, message: 'Aadhaar OCR backend is healthy.' })
})

app.use('/api/aadhaar', ocrLimiter, aadhaarRouter)

app.use((_req, res) => {
  res.status(404).json({
    status: false,
    message: 'Requested endpoint was not found.',
  })
})

app.use((err, _req, res, _next) => {
  const statusCode =
    typeof err?.status === 'number' && err.status >= 400 && err.status < 600
      ? err.status
      : 500
  const message =
    statusCode < 500 && typeof err?.message === 'string' && err.message.trim()
      ? err.message
      : 'Internal server error while processing the request.'

  res.status(statusCode).json({
    status: false,
    message,
  })
})

export default app
