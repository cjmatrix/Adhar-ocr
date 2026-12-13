import app from './app.js'
import { env } from './config/env.js'
import { terminateOcrWorkers } from './services/ocrService.js'

const server = app.listen(env.port, () => {
  console.log(`Aadhaar OCR backend listening on port ${env.port}`)
})

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`)
  server.close(async () => {
    await terminateOcrWorkers()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
