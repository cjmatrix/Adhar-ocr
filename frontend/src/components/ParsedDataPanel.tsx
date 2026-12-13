import type { AadhaarParsedData } from '../types/aadhaar'
import { sanitizeTextValue } from '../utils/imageValidation'

interface ParsedDataPanelProps {
  data: AadhaarParsedData
}

interface FieldRowProps {
  label: string
  value: string
  fullWidth?: boolean
}

function FieldRow({ label, value, fullWidth = false }: FieldRowProps) {
  return (
    <div className={fullWidth ? 'sm:col-span-2' : ''}>
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className="mt-1 min-h-7 border-b border-slate-300 pb-1 text-sm font-medium text-slate-800 break-words">
        {value || '—'}
      </p>
    </div>
  )
}

export function ParsedDataPanel({ data }: ParsedDataPanelProps) {
  const uid = sanitizeTextValue(data.UID)
  const name = sanitizeTextValue(data.Name)
  const dob = sanitizeTextValue(data.DOB)
  const gender = sanitizeTextValue(data.Gender)
  const address = sanitizeTextValue(data.address)
  const pincode = sanitizeTextValue(data.pincode)
  const ageBand = sanitizeTextValue(data.age_band)
  const maskedMobile = sanitizeTextValue(data.maskedMobileNumber)
  const isUidSame = sanitizeTextValue(data.isUidSame)

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold text-slate-700">Parsed Data</h2>
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs sm:grid-cols-2">
        <FieldRow label="Aadhaar Number" value={uid} />
        <FieldRow label="Name on Aadhaar" value={name} />
        <FieldRow label="Date of birth" value={dob} />
        <FieldRow label="Gender" value={gender} />
        <FieldRow label="Address" value={address} fullWidth />
        <FieldRow label="Pincode" value={pincode} />
        {ageBand && <FieldRow label="Age Band" value={ageBand} />}
        {maskedMobile && <FieldRow label="Masked Mobile" value={maskedMobile} />}
        {isUidSame && <FieldRow label="Back UID Check" value={isUidSame} />}
      </div>
    </section>
  )
}
