'use client'

import { useState, useCallback } from 'react'

const ROUTES_BY_TYPE = {
    text: process.env.NEXT_PUBLIC_API_TEXT,
    image: process.env.NEXT_PUBLIC_API_IMAGE,
    video: process.env.NEXT_PUBLIC_API_VIDEO
}

const ALLOWED_TYPES = {
    text: ['text/plain', 'text/markdown', 'application/pdf'],
    image: ['image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp'],
    video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
}

const ALL_ALLOWED_MIME_TYPES = [
    ...ALLOWED_TYPES.text,
    ...ALLOWED_TYPES.image,
    ...ALLOWED_TYPES.video,
]

export default function UploadArea() {
    const [file, setFile] = useState<File | null>(null)
    const [status, setStatus] = useState<String | null>(null)
    const [isValid, setIsValid] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [uploadType, setUploadType] = useState<'text' | 'image' | 'video' | null>(null)
    const [targetUrl, setTargetUrl] = useState('')
    const [apiResponse, setApiResponse] = useState<any>(null)

    const getFileTypeAndUrl = useCallback((file: File) => {
        const mimeType = file.type || 'application/octet-stream'

        if (ALLOWED_TYPES.text.some(t => t === mimeType)) {
            return { type: 'text' as const, url: ROUTES_BY_TYPE.text }
        }
        if (ALLOWED_TYPES.image.some(t => t === mimeType)) {
            return { type: 'image' as const, url: ROUTES_BY_TYPE.image }
        }
        if (ALLOWED_TYPES.video.some(t => t === mimeType)) {
            return { type: 'video' as const, url: ROUTES_BY_TYPE.video }
        }

        return null
    }, [])

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0] || null
        setStatus(null)

        if (!selected) {
            setFile(null)
            setIsValid(false)
            setUploadType(null)
            return
        }
        const fileTypeInfo = getFileTypeAndUrl(selected)
        if (!fileTypeInfo) {
            setStatus(`Unsupported type: ${selected.type}`)
            setFile(null)
            return
        }

        setFile(selected)
        setUploadType(fileTypeInfo.type)
        setTargetUrl(fileTypeInfo.url)
        setIsValid(true)
        setStatus(`${fileTypeInfo.type.toUpperCase()} file ready -> ${fileTypeInfo.type} app`)
    }

    const handleUpload = async () => {
        if (!file || !isValid || !uploadType || !targetUrl) return

        setUploading(true)
        setApiResponse(null)

        const formData = new FormData()
        formData.append('file', file)

        try {
            console.log(`Sending to: ${targetUrl}`)
            const response = await fetch(targetUrl, {
                method: 'POST',
                body: formData,
            })

            const data = await response.json()
            setApiResponse(data)

            if (!response.ok) {
                setStatus(`Backend error: ${JSON.stringify(data)}`)
            }
        } catch (error) {
            setStatus(`Network error: ${error} Check ${uploadType} server is running.`)
        } finally {
            setUploading(false)
        }
    }

    return (
        <div>
            <div>
                <label>
                    Select File (text, video, image)
                </label>
                <input
                    type='file'
                    onChange={handleFileChange}
                    disabled={uploading}
                    accept='.txt,.md,.pdf,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov'
                />
                {uploadType && (
                    <div>Will send to: <code>{uploadType}/api/upload</code></div>
                )}
            </div>

            <button
                onClick={handleUpload}
                disabled={!isValid || uploading}
            >
                {uploading ? 'Uploading...' : `Analyze ${uploadType?.toUpperCase() || ''}`}
            </button>

            {apiResponse && (
                <div>
                    <pre>{JSON.stringify(apiResponse, null, 2)}</pre>
                </div>
            )}

            {status && !apiResponse && (
                <div>{status}</div>
            )}
        </div>
    )
}