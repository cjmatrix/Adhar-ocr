import { useEffect, useRef, useState } from 'react'
import { AadhaarUploadCard } from './components/AadhaarUploadCard'
import { ApiResponsePanel } from './components/ApiResponsePanel'
import { ParsedDataPanel } from './components/ParsedDataPanel'
import { AadhaarApiError, parseAadhaarImages } from './services/aadhaarApi'
import type {
  AadhaarApiResponse,
  AadhaarSide,
  ImageFileState,
} from './types/aadhaar'
import { validateAadhaarImage } from './utils/imageValidation'

export function App() {
  const [frontImage, setFrontImage] = useState<ImageFileState | null>(null)
  const [backImage, setBackImage] = useState<ImageFileState | null>(null)
  const [frontError, setFrontError] = useState<string | null>(null)
  const [backError, setBackError] = useState<string | null>(null)
  const [validatingSide, setValidatingSide] = useState<AadhaarSide | null>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [apiResponse, setApiResponse] = useState<AadhaarApiResponse | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [errorPayload, setErrorPayload] =
    useState<Partial<AadhaarApiResponse> | null>(null)

  const abortControllerRef = useRef<AbortController | null>(null)
  const frontUrlRef = useRef<string | null>(null)
  const backUrlRef = useRef<string | null>(null)

  useEffect(() => {
    frontUrlRef.current = frontImage?.previewUrl ?? null
  }, [frontImage])

  useEffect(() => {
    backUrlRef.current = backImage?.previewUrl ?? null
  }, [backImage])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
      if (frontUrlRef.current) {
        URL.revokeObjectURL(frontUrlRef.current)
      }
      if (backUrlRef.current) {
        URL.revokeObjectURL(backUrlRef.current)
      }
    }
  }, [])

  function clearResults() {
    setApiResponse(null)
    setApiError(null)
    setErrorPayload(null)
    setUploadProgress(0)
  }

  async function handleSelectFile(side: AadhaarSide, file: File) {
    const setSideError = side === 'front' ? setFrontError : setBackError
    const setSideImage = side === 'front' ? setFrontImage : setBackImage
    const currentImage = side === 'front' ? frontImage : backImage

    setSideError(null)
    setValidatingSide(side)

    const result = await validateAadhaarImage(file)
    setValidatingSide((prev) => (prev === side ? null : prev))

    if (!result.valid || !result.width || !result.height || !result.sanitizedName) {
      setSideError(result.error ?? 'Invalid image file.')
      return
    }

    if (currentImage) {
      URL.revokeObjectURL(currentImage.previewUrl)
    }

    const previewUrl = URL.createObjectURL(file)
    setSideImage({
      file,
      previewUrl,
      width: result.width,
      height: result.height,
      sanitizedName: result.sanitizedName,
    })
    clearResults()
  }

  function handleRemoveFile(side: AadhaarSide) {
    if (side === 'front') {
      if (frontImage) {
        URL.revokeObjectURL(frontImage.previewUrl)
      }
      setFrontImage(null)
      setFrontError(null)
    } else {
      if (backImage) {
        URL.revokeObjectURL(backImage.previewUrl)
      }
      setBackImage(null)
      setBackError(null)
    }
    clearResults()
  }

  function handleResetAll() {
    abortControllerRef.current?.abort()
    if (frontImage) {
      URL.revokeObjectURL(frontImage.previewUrl)
    }
    if (backImage) {
      URL.revokeObjectURL(backImage.previewUrl)
    }
    setFrontImage(null)
    setBackImage(null)
    setFrontError(null)
    setBackError(null)
    setIsLoading(false)
    clearResults()
  }

  async function handleParseAadhaar() {
    let hasValidationError = false

    if (!frontImage) {
      setFrontError('Please upload the Aadhaar front image.')
      hasValidationError = true
    } else {
      setFrontError(null)
    }

    if (!backImage) {
      setBackError('Please upload the Aadhaar back image.')
      hasValidationError = true
    } else {
      setBackError(null)
    }

    if (hasValidationError || !frontImage || !backImage) {
      return
    }

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setIsLoading(true)
    setUploadProgress(0)
    setApiError(null)
    setErrorPayload(null)
    setApiResponse(null)

    try {
      const response = await parseAadhaarImages(
        frontImage.file,
        backImage.file,
        (percent) => setUploadProgress(percent),
        controller.signal,
      )
      setApiResponse(response)
    } catch (error) {
      if (error instanceof AadhaarApiError) {
        setApiError(error.message)
        if (error.payload) {
          setErrorPayload(error.payload)
        }
      } else if (error instanceof Error) {
        setApiError(error.message)
      } else {
        setApiError('Failed to process Aadhaar images.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  function handleCancelRequest() {
    abortControllerRef.current?.abort()
    setIsLoading(false)
  }

  const hasAnyState = Boolean(
    frontImage || backImage || apiResponse || apiError || frontError || backError,
  )

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Aadhaar OCR System
            </h1>
            <p className="text-xs text-slate-500">
              Upload front and back images of your Aadhaar card to extract details
            </p>
          </div>
          {hasAnyState && (
            <button
              type="button"
              onClick={handleResetAll}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <AadhaarUploadCard
              label="Aadhaar Front"
              imageState={frontImage}
              error={frontError}
              isValidating={validatingSide === 'front'}
              disabled={isLoading}
              onSelectFile={(file) => handleSelectFile('front', file)}
              onRemoveFile={() => handleRemoveFile('front')}
            />

            <AadhaarUploadCard
              label="Aadhaar Back"
              imageState={backImage}
              error={backError}
              isValidating={validatingSide === 'back'}
              disabled={isLoading}
              onSelectFile={(file) => handleSelectFile('back', file)}
              onRemoveFile={() => handleRemoveFile('back')}
            />

            <button
              type="button"
              disabled={isLoading || validatingSide !== null}
              onClick={handleParseAadhaar}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-xs font-semibold tracking-wider text-white uppercase shadow-xs transition hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-blue-400"
            >
              {isLoading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  PARSING AADHAAR...
                </>
              ) : (
                'PARSE AADHAAR'
              )}
            </button>
          </div>

          <div className="space-y-6 lg:col-span-7">
            {apiResponse?.data && <ParsedDataPanel data={apiResponse.data} />}

            <ApiResponsePanel
              isLoading={isLoading}
              uploadProgress={uploadProgress}
              apiError={apiError}
              errorPayload={errorPayload}
              apiResponse={apiResponse}
              onCancel={handleCancelRequest}
            />
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
