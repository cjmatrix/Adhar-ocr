export function sanitizeText(value) {
  if (typeof value !== 'string') {
    return ''
  }
  return Array.from(value, (ch) => {
    const code = ch.charCodeAt(0)
    return code < 32 || code === 127 ? ' ' : ch
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

export function formatAadhaarUid(digits) {
  const clean = digits.replace(/\D/g, '')
  if (clean.length !== 12) {
    return clean
  }
  return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8, 12)}`
}
