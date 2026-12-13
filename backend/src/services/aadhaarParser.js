import { formatAadhaarUid, sanitizeText } from '../utils/sanitize.js'
import { isValidVerhoeff } from '../utils/verhoeff.js'

const BOILERPLATE_PATTERNS = [
  /government\s*of\s*india/i,
  /unique\s*identification/i,
  /authority\s*of\s*india/i,
  /mera\s*aadhaar/i,
  /aadhaar/i,
  /enrol+ment/i,
  /download/i,
  /\bvid\b/i,
  /\bhelp@uidai/i,
  /www\.uidai/i,
  /\b1947\b/,
]

function extractUid(rawText) {
  const cleanedText = rawText
    .replace(/^.*\bVID\b.*$/gim, ' ')
    .replace(/\b\d{4}[ \t-]{0,4}\d{4}[ \t-]{0,4}\d{4}[ \t-]{0,4}\d{4}\b/g, ' ')
  const matches =
    cleanedText.match(/(?<![\d-])\d{4}[ \t-]{0,4}\d{4}[ \t-]{0,4}\d{4}(?![ \t-]?\d)/g) ?? []
  const candidates = matches.map((m) => m.replace(/\D/g, ''))

  const verhoeffMatch = candidates.find((digits) => isValidVerhoeff(digits))
  if (verhoeffMatch) {
    return formatAadhaarUid(verhoeffMatch)
  }

  const plausibleMatch = candidates.find((digits) => !/^[01]/.test(digits))
  if (plausibleMatch) {
    return formatAadhaarUid(plausibleMatch)
  }

  return ''
}

function extractDob(rawText) {
  const labeledMatch = rawText.match(
    /(?:DOB|D\.O\.B|Date\s*of\s*Birth)\s*[:\-]?\s*(\d{2}[/-]\d{2}[/-]\d{4})/i,
  )
  if (labeledMatch?.[1]) {
    return labeledMatch[1].replace(/-/g, '/')
  }

  const anyDateMatch = rawText.match(/\b(\d{2}[/-]\d{2}[/-](?:19|20)\d{2})\b/)
  if (anyDateMatch?.[1]) {
    return anyDateMatch[1].replace(/-/g, '/')
  }

  const yobMatch = rawText.match(
    /(?:Year\s*of\s*Birth|YOB)\s*[:\-]?\s*((?:19|20)\d{2})/i,
  )
  if (yobMatch?.[1]) {
    return yobMatch[1]
  }

  return ''
}

function computeAgeBand(dob) {
  if (!dob) {
    return ''
  }

  let birthYear = 0
  let birthMonth = 1
  let birthDay = 1

  const fullDateMatch = dob.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (fullDateMatch) {
    birthDay = Number(fullDateMatch[1])
    birthMonth = Number(fullDateMatch[2])
    birthYear = Number(fullDateMatch[3])
  } else if (/^\d{4}$/.test(dob)) {
    birthYear = Number(dob)
  } else {
    return ''
  }

  const now = new Date()
  let age = now.getFullYear() - birthYear
  const currentMonth = now.getMonth() + 1
  if (
    fullDateMatch &&
    (currentMonth < birthMonth ||
      (currentMonth === birthMonth && now.getDate() < birthDay))
  ) {
    age -= 1
  }

  if (age < 0 || age > 120) {
    return ''
  }

  const lower = Math.floor(age / 10) * 10
  return `${lower}-${lower + 10}`
}

function extractGender(rawText) {
  const match = rawText.match(/\b(TRANSGENDER|FEMALE|MALE)\b/i)
  return match?.[1] ? match[1].toUpperCase() : ''
}

function isLikelyNameLine(line) {
  if (!line || line.length < 3) {
    return false
  }
  if (BOILERPLATE_PATTERNS.some((pattern) => pattern.test(line))) {
    return false
  }
  if (/\b(?:DOB|MALE|FEMALE|TRANSGENDER|YEAR OF BIRTH|ADDRESS)\b/i.test(line)) {
    return false
  }
  if (/\d{3,}/.test(line)) {
    return false
  }
  const letters = line.replace(/[^A-Za-z]/g, '')
  return letters.length >= 3 && /^[A-Za-z.\s'-]+$/.test(line)
}

function extractName(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => sanitizeText(line.replace(/[^A-Za-z0-9.\s':/-]/g, ' ')))
    .filter(Boolean)

  const anchorIndex = lines.findIndex((line) =>
    /(?:DOB|D\.O\.B|Date\s*of\s*Birth|Year\s*of\s*Birth|YOB|\d{2}[/-]\d{2}[/-](?:19|20)\d{2})/i.test(
      line,
    ),
  )

  if (anchorIndex > 0) {
    for (let i = anchorIndex - 1; i >= 0; i -= 1) {
      if (isLikelyNameLine(lines[i])) {
        return lines[i].replace(/^[a-z]\s+(?=[A-Z])/, '').trim()
      }
    }
  }

  const toIndex = lines.findIndex((line) => /^To$/i.test(line))
  if (toIndex !== -1 && toIndex + 1 < lines.length && isLikelyNameLine(lines[toIndex + 1])) {
    return lines[toIndex + 1]
  }

  return lines.find((line) => isLikelyNameLine(line)) ?? ''
}

function extractMaskedMobile(frontText, backText) {
  const combined = `${frontText}\n${backText}`
  const maskedMatch = combined.match(/([*xX]{4,8}\d{2,4})/)
  if (maskedMatch?.[1]) {
    return maskedMatch[1].replace(/[xX]/g, '*')
  }

  const labeledPhone = combined.match(
    /(?:Mobile|Mob|Phone)\s*[:\-]?\s*(?:\+91[\s-]?)?([6-9]\d{9})/i,
  )
  if (labeledPhone?.[1]) {
    return `******${labeledPhone[1].slice(-4)}`
  }

  return ''
}

function extractPincode(backText) {
  const matches = backText.match(/\b([1-9]\d{5})\b/g)
  if (!matches || matches.length === 0) {
    return ''
  }
  return matches[matches.length - 1]
}

function extractAddress(backText, pincode) {
  const lines = backText
    .split(/\r?\n/)
    .map((line) => sanitizeText(line.replace(/[|©§®™~]/g, ' ')))
    .filter(Boolean)

  let startIndex = lines.findIndex((line) =>
    /\b(?:C\/O|S\/O|D\/O|W\/O|Care\s*of)\b/i.test(line),
  )
  if (startIndex === -1) {
    startIndex = lines.findIndex((line) => /\bAddress\b/i.test(line))
  }
  if (startIndex === -1) {
    startIndex = lines.findIndex((line) => /\bTo\b/i.test(line))
  }

  const relevantLines = startIndex !== -1 ? lines.slice(startIndex) : lines
  const addressLines = []

  for (const rawLine of relevantLines) {
    if (BOILERPLATE_PATTERNS.some((pattern) => pattern.test(rawLine))) {
      continue
    }
    if (/^\d{4}[ \t-]?\d{4}[ \t-]?\d{4}$/.test(rawLine)) {
      continue
    }

    const cleanedLine = rawLine
      .replace(/^.*?\bAddress\s*[:\-]?\s*/i, '')
      .replace(/^To\s*[:\-]?\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()

    if (!cleanedLine || cleanedLine.length < 3) {
      continue
    }

    addressLines.push(cleanedLine)

    if (pincode && cleanedLine.includes(pincode)) {
      break
    }
  }

  let joined = addressLines.join(', ').replace(/,\s*,+/g, ', ').replace(/\s+/g, ' ').trim()
  if (pincode && joined.includes(pincode)) {
    const endIdx = joined.indexOf(pincode) + pincode.length
    joined = joined.slice(0, endIdx).trim()
  }

  return joined.replace(/^[,\-:\s']+|[,\-:\s']+$/g, '')
}

function compareBackUid(frontUid, backUid) {
  if (!backUid) {
    return 'Back UID Not Found'
  }
  if (!frontUid) {
    return 'Front UID Not Found'
  }
  return frontUid === backUid ? 'UID Matched' : 'UID Mismatch'
}

export function parseAadhaarOcrText(frontText, backText) {
  const frontUid = extractUid(frontText)
  const backUid = extractUid(backText)
  const uid = frontUid || backUid
  const name = extractName(frontText)
  const dob = extractDob(frontText)
  const gender = extractGender(frontText)
  const pincode = extractPincode(backText)
  const address = extractAddress(backText, pincode)
  const ageBand = computeAgeBand(dob)
  const maskedMobileNumber = extractMaskedMobile(frontText, backText)
  const isUidSame = compareBackUid(frontUid, backUid)

  return {
    Name: name,
    DOB: dob,
    Gender: gender,
    UID: uid,
    address,
    pincode,
    age_band: ageBand,
    maskedMobileNumber,
    isUidSame,
  }
}
