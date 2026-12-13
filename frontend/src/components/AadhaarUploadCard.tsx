import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react'
import type { ImageFileState } from '../types/aadhaar'
import { ACCEPTED_FILE_INPUT, formatFileSize } from '../utils/imageValidation'
import { CameraCaptureModal } from './CameraCaptureModal'

interface AadhaarUploadCardProps {
  label: string
  imageState: ImageFileState | null
  error: string | null
  isValidating: boolean
  disabled: boolean
  onSelectFile: (file: File) => void
  onRemoveFile: () => void
}

export function AadhaarUploadCard({
  label,
  imageState,
  error,
  isValidating,
  disabled,
  onSelectFile,
  onRemoveFile,
}: AadhaarUploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isCameraOpen, setIsCameraOpen] = useState(false)

  function openFilePicker() {
    if (disabled || isValidating) {
      return
    }
    inputRef.current?.click()
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      onSelectFile(file)
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!disabled && !isValidating) {
      setIsDragging(true)
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    if (disabled || isValidating) {
      return
    }
    const file = event.dataTransfer.files?.[0]
    if (file) {
      onSelectFile(file)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openFilePicker()
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-600">{label}</span>
        {imageState && (
          <span className="text-[11px] font-medium text-emerald-700">
            {imageState.width}x{imageState.height} • {formatFileSize(imageState.file.size)}
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_FILE_INPUT}
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled}
      />

      {!imageState ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={`Upload or capture ${label}`}
          onClick={openFilePicker}
          onKeyDown={handleKeyDown}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border px-4 py-6 text-center transition ${
            error
              ? 'border-red-300 bg-red-50/40'
              : isDragging
                ? 'border-blue-500 bg-blue-50/70'
                : 'border-dashed border-slate-300 bg-slate-100/80 hover:border-blue-400 hover:bg-slate-100'
          } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
        >
          {isValidating ? (
            <div className="flex flex-col items-center gap-2">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              <span className="text-xs font-medium text-slate-600">
                Validating image...
              </span>
            </div>
          ) : (
            <>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96ZM14 13v4h-4v-4H7l5-5 5 5h-3Z" />
                </svg>
              </div>
              <p className="text-xs font-medium text-blue-600">
                Click here to Upload/Capture
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Drag and drop JPG, PNG, or WEBP (max 5 MB)
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation()
                  setIsCameraOpen(true)
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed"
              >
                <svg
                  className="h-3.5 w-3.5 text-slate-600"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                Use Camera
              </button>
            </>
          )}
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`overflow-hidden rounded-xl border bg-slate-900 shadow-xs transition ${
            isDragging ? 'border-blue-500 ring-2 ring-blue-300' : 'border-slate-300'
          }`}
        >
          <div className="relative flex h-48 items-center justify-center bg-slate-950 p-2">
            <img
              src={imageState.previewUrl}
              alt={`${label} preview`}
              className="max-h-full max-w-full rounded object-contain"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={onRemoveFile}
              aria-label={`Remove ${label}`}
              className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/80 text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
            <span className="absolute bottom-2 left-2 max-w-[75%] truncate rounded bg-slate-900/75 px-2 py-0.5 text-[10px] text-slate-200">
              {imageState.sanitizedName}
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 bg-slate-700 px-3 py-2">
            <button
              type="button"
              disabled={disabled || isValidating}
              onClick={openFilePicker}
              className="inline-flex items-center gap-1.5 rounded bg-slate-800 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              Press to Re-capture/Upload
            </button>
            <button
              type="button"
              disabled={disabled || isValidating}
              onClick={() => setIsCameraOpen(true)}
              aria-label={`Capture ${label} with camera`}
              className="rounded border border-slate-500 px-2 py-1 text-[11px] font-medium text-slate-100 transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Camera
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      {isCameraOpen && (
        <CameraCaptureModal
          title={`Capture ${label}`}
          onCapture={onSelectFile}
          onClose={() => setIsCameraOpen(false)}
        />
      )}
    </div>
  )
}
