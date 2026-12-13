import { useState } from 'react'
import type { AadhaarApiResponse } from '../types/aadhaar'

interface ApiResponsePanelProps {
  isLoading: boolean
  uploadProgress: number
  apiError: string | null
  errorPayload: Partial<AadhaarApiResponse> | null
  apiResponse: AadhaarApiResponse | null
  onCancel: () => void
}

export function ApiResponsePanel({
  isLoading,
  uploadProgress,
  apiError,
  errorPayload,
  apiResponse,
  onCancel,
}: ApiResponsePanelProps) {
  const [copied, setCopied] = useState(false)

  const displayPayload = apiResponse ?? errorPayload
  const formattedJson = displayPayload
    ? JSON.stringify(displayPayload, null, 2)
    : null

  async function handleCopyJson() {
    if (!formattedJson) {
      return
    }
    try {
      await navigator.clipboard.writeText(formattedJson)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">API Response</h2>
        {formattedJson && !isLoading && (
          <button
            type="button"
            onClick={handleCopyJson}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            {copied ? 'Copied' : 'Copy JSON'}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-blue-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>
              {uploadProgress < 100
                ? `Uploading images to server (${uploadProgress}%)...`
                : 'Extracting Aadhaar details via OCR...'}
            </span>
            <button
              type="button"
              onClick={onCancel}
              className="rounded px-2 py-0.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
            >
              Cancel
            </button>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${Math.max(uploadProgress, 8)}%` }}
            />
          </div>
        </div>
      ) : apiError ? (
        <div className="space-y-3">
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {apiError}
          </div>
          {formattedJson && (
            <pre className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4 font-mono text-xs leading-relaxed text-slate-700">
              {formattedJson}
            </pre>
          )}
        </div>
      ) : formattedJson ? (
        <pre className="max-h-96 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4 font-mono text-xs leading-relaxed text-slate-700">
          {formattedJson}
        </pre>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-100 px-6 py-8 text-center">
          <p className="text-xs font-medium text-slate-500">
            "Start Performing OCR by inputting your Aadhaar front and back"
          </p>
        </div>
      )}
    </section>
  )
}
