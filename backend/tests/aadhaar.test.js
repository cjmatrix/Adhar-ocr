import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import sharp from 'sharp'
import app from '../src/app.js'
import { parseAadhaarOcrText } from '../src/services/aadhaarParser.js'
import { terminateOcrWorkers } from '../src/services/ocrService.js'
import { preprocessForOcr } from '../src/services/preprocessService.js'
import { isValidVerhoeff } from '../src/utils/verhoeff.js'

async function createTextPngBuffer(lines) {
  const tspans = lines
    .map(
      (line, index) =>
        `<tspan x="40" dy="${index === 0 ? 0 : 48}">${line}</tspan>`,
    )
    .join('')

  const svg = `
    <svg width="900" height="520" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#ffffff"/>
      <text x="40" y="90" font-family="DejaVu Sans, Arial, sans-serif" font-size="32" font-weight="600" fill="#000000">
        ${tspans}
      </text>
    </svg>
  `
  return sharp(Buffer.from(svg)).png().toBuffer()
}

describe('Verhoeff checksum validation', () => {
  test('accepts valid 12-digit Aadhaar number and rejects invalid ones', () => {
    assert.equal(isValidVerhoeff('2345 6789 0124'), true)
    assert.equal(isValidVerhoeff('234567890125'), false)
    assert.equal(isValidVerhoeff('134567890124'), false)
    assert.equal(isValidVerhoeff('12345'), false)
  })
})

describe('Aadhaar OCR text parser', () => {
  test('extracts front and back fields cleanly', () => {
    const frontText = [
      'Government of India',
      'Rohan Singh',
      'DOB: 05/11/1997',
      'MALE',
      'Mobile: ******1295',
      '2345 6789 0124',
    ].join('\n')

    const backText = [
      'Unique Identification Authority of India',
      'Address:',
      'S/O Rajesh Singh, NRI Complex',
      'Sector-56, Navi Mumbai, Maharashtra - 400706',
    ].join('\n')

    const parsed = parseAadhaarOcrText(frontText, backText)
    assert.equal(parsed.Name, 'Rohan Singh')
    assert.equal(parsed.DOB, '05/11/1997')
    assert.equal(parsed.Gender, 'MALE')
    assert.equal(parsed.UID, '2345 6789 0124')
    assert.equal(parsed.pincode, '400706')
    assert.match(parsed.address, /NRI Complex/)
    assert.equal(parsed.maskedMobileNumber, '******1295')
    assert.equal(parsed.isUidSame, 'Back UID Not Found')
    assert.match(parsed.age_band, /^\d+-\d+$/)
  })

  test('detects matching UID on back image', () => {
    const frontText = 'Priya Sharma\nDOB: 12/03/1995\nFEMALE\n2345 6789 0124'
    const backText = 'Address: 12 MG Road, Bengaluru 560001\n2345 6789 0124'
    const parsed = parseAadhaarOcrText(frontText, backText)
    assert.equal(parsed.isUidSame, 'UID Matched')
  })

  test('falls back to back UID, ignores 16-digit VID, and strips QR pipe noise', () => {
    const frontText = [
      'Government of India',
      'g Poonam Kumari',
      'DOB: 29/09/1989',
      'FEMALE',
      'VID : 9147 9765 6760 4471',
    ].join('\n')

    const backText = [
      "' | Address: LR ER §",
      'W/O,Aman Kumar, Mig - 159 A, Housing',
      'Board Colony, Kalka, Panchkula, Haryana - 133302',
      '2163 4062 8881',
      'VID : 9147 9765 6760 4471',
    ].join('\n')

    const parsed = parseAadhaarOcrText(frontText, backText)
    assert.equal(parsed.UID, '2163 4062 8881')
    assert.equal(parsed.Name, 'Poonam Kumari')
    assert.equal(parsed.isUidSame, 'Front UID Not Found')
    assert.equal(
      parsed.address,
      'W/O,Aman Kumar, Mig - 159 A, Housing, Board Colony, Kalka, Panchkula, Haryana - 133302',
    )
    assert.equal(parsed.pincode, '133302')
  })
})

describe('Image preprocessing', () => {
  test('converts uploaded image to normalized grayscale PNG buffer', async () => {
    const input = await sharp({
      create: {
        width: 400,
        height: 250,
        channels: 3,
        background: { r: 220, g: 230, b: 240 },
      },
    })
      .jpeg()
      .toBuffer()

    const processed = await preprocessForOcr(input)
    const meta = await sharp(processed).metadata()
    assert.equal(meta.format, 'png')
    assert.equal(meta.channels, 1)
    assert.equal(meta.width, 1640)
  })
})

describe('Aadhaar HTTP API endpoints', () => {
  let server
  let baseUrl

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const address = server.address()
        baseUrl = `http://127.0.0.1:${address.port}`
        resolve()
      })
    })
  })

  after(async () => {
    await terminateOcrWorkers()
    await new Promise((resolve) => server.close(resolve))
  })

  test('GET /api/health returns 200', async () => {
    const res = await fetch(`${baseUrl}/api/health`)
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.status, true)
  })

  test('POST /api/aadhaar/ocr rejects missing files', async () => {
    const form = new FormData()
    const res = await fetch(`${baseUrl}/api/aadhaar/ocr`, {
      method: 'POST',
      body: form,
    })
    const body = await res.json()
    assert.equal(res.status, 400)
    assert.equal(body.status, false)
    assert.match(body.message, /required/i)
  })

  test('POST /api/aadhaar/ocr rejects spoofed non-image bytes', async () => {
    const form = new FormData()
    form.append(
      'front',
      new Blob(['not actually a jpeg image'], { type: 'image/jpeg' }),
      'fake-front.jpg',
    )
    form.append(
      'back',
      new Blob(['not actually a png image'], { type: 'image/png' }),
      'fake-back.png',
    )

    const res = await fetch(`${baseUrl}/api/aadhaar/ocr`, {
      method: 'POST',
      body: form,
    })
    const body = await res.json()
    assert.equal(res.status, 400)
    assert.equal(body.status, false)
    assert.match(body.message, /does not match a valid/i)
  })

  test('POST /api/aadhaar/ocr rejects undersized image dimensions', async () => {
    const tinyPng = await sharp({
      create: {
        width: 80,
        height: 80,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .png()
      .toBuffer()

    const form = new FormData()
    form.append('front', new Blob([tinyPng], { type: 'image/png' }), 'front.png')
    form.append('back', new Blob([tinyPng], { type: 'image/png' }), 'back.png')

    const res = await fetch(`${baseUrl}/api/aadhaar/ocr`, {
      method: 'POST',
      body: form,
    })
    const body = await res.json()
    assert.equal(res.status, 400)
    assert.equal(body.status, false)
    assert.match(body.message, /resolution/i)
  })

  test('POST /api/aadhaar/ocr extracts fields end-to-end from valid images', async () => {
    const frontBuffer = await createTextPngBuffer([
      'Government of India',
      'Aarav Patel',
      'DOB: 15/08/1996',
      'MALE',
      '2345 6789 0124',
    ])
    const backBuffer = await createTextPngBuffer([
      'Address:',
      'S/O Vikram Patel, 42 Lake View Road',
      'Pune, Maharashtra 411001',
    ])

    const form = new FormData()
    form.append('front', new Blob([frontBuffer], { type: 'image/png' }), 'front.png')
    form.append('back', new Blob([backBuffer], { type: 'image/png' }), 'back.png')

    const res = await fetch(`${baseUrl}/api/aadhaar/ocr`, {
      method: 'POST',
      body: form,
    })
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.status, true)
    assert.equal(body.message, 'Parsing Successfull')
    assert.equal(body.data.UID, '2345 6789 0124')
    assert.equal(body.data.DOB, '15/08/1996')
    assert.equal(body.data.Gender, 'MALE')
    assert.equal(body.data.pincode, '411001')
  })
})
