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

export default function UploadArea() {
    const [file, setFile] = useState<File | null>(null)
    const [status, setStatus] = useState<string | null>(null)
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
        setApiResponse(null)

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
            setIsValid(false)
            return
        }

        setFile(selected)
        setUploadType(fileTypeInfo.type)
        setTargetUrl(fileTypeInfo.url || '')
        setIsValid(true)
        setStatus(`${fileTypeInfo.type.toUpperCase()} file ready`)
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
        <div className="mb-10 w-full">
            <div className="group relative w-full bg-white dark:bg-card-dark rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-primary dark:hover:border-primary transition-all duration-300 hover:shadow-2xl hover:shadow-primary/5 overflow-hidden">
                <input
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-50"
                    type="file"
                    onChange={handleFileChange}
                    disabled={uploading}
                    accept=".txt,.md,.pdf,.jpeg,.jpg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi"
                />
                <div className="flex flex-col items-center justify-center py-20 px-6 text-center relative pointer-events-none">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                    <div className="flex items-center justify-center mb-8 relative">
                        <div className="flex -space-x-4 relative z-10">
                            <div className="size-16 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 shadow-lg flex items-center justify-center border-2 border-white dark:border-card-dark transform -rotate-12 group-hover:-translate-x-4 group-hover:-rotate-12 transition-all duration-300">
                                <span className="material-symbols-outlined text-3xl">description</span>
                            </div>
                            <div className="size-20 rounded-2xl bg-white dark:bg-gray-800 text-primary shadow-xl flex items-center justify-center border-4 border-white dark:border-card-dark z-20 relative transform group-hover:scale-110 transition-transform duration-300">
                                <span className="material-symbols-outlined text-4xl">cloud_upload</span>
                            </div>
                            <div className="size-16 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 shadow-lg flex items-center justify-center border-2 border-white dark:border-card-dark transform rotate-12 group-hover:translate-x-4 group-hover:rotate-12 transition-all duration-300">
                                <span className="material-symbols-outlined text-3xl">perm_media</span>
                            </div>
                        </div>
                    </div>

                    <h2 className="text-3xl font-bold mb-3 text-gray-900 dark:text-white group-hover:text-primary transition-colors">
                        {file ? file.name : 'Drag & Drop or Click to Upload'}
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400 text-lg max-w-lg mx-auto mb-8 font-body">
                        {file ? (
                            <span className="text-primary font-medium">{uploadType?.toUpperCase()} file selected</span>
                        ) : (
                            <>
                                One place for all your files. We support automatic detection for{' '}
                                <span className="text-gray-700 dark:text-gray-200 font-medium">Text, Image, and Video</span> formats.
                            </>
                        )}
                    </p>
                    <div className="flex flex-wrap justify-center gap-3 mb-8">
                        <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${uploadType === 'text' ? 'bg-blue-100 dark:bg-blue-900/40 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300' : 'bg-gray-50 dark:bg-gray-800/50 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/20 group-hover:border-blue-200 dark:group-hover:border-blue-800'}`}>
                            <span className="material-symbols-outlined text-lg">description</span>
                            Text Documents
                        </span>
                        <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${uploadType === 'image' ? 'bg-purple-100 dark:bg-purple-900/40 border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300' : 'bg-gray-50 dark:bg-gray-800/50 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 group-hover:bg-purple-50 dark:group-hover:bg-purple-900/20 group-hover:border-purple-200 dark:group-hover:border-purple-800'}`}>
                            <span className="material-symbols-outlined text-lg">image</span>
                            Images
                        </span>
                        <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${uploadType === 'video' ? 'bg-rose-100 dark:bg-rose-900/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300' : 'bg-gray-50 dark:bg-gray-800/50 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 group-hover:bg-rose-50 dark:group-hover:bg-rose-900/20 group-hover:border-rose-200 dark:group-hover:border-rose-800'}`}>
                            <span className="material-symbols-outlined text-lg">movie</span>
                            Video
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-gray-400 dark:text-gray-500 font-mono uppercase tracking-wide">
                        <span>.txt / .pdf / .md</span>
                        <span className="size-1 rounded-full bg-gray-300 dark:bg-gray-700"></span>
                        <span>.jpg / .png / .webp</span>
                        <span className="size-1 rounded-full bg-gray-300 dark:bg-gray-700"></span>
                        <span>.mp4 / .mov / .avi</span>
                    </div>
                </div>
            </div>

            {file && (
                <div className="mt-6 flex justify-center">
                    <button
                        onClick={handleUpload}
                        disabled={!isValid || uploading}
                        className="inline-flex items-center gap-2 px-8 py-4 bg-primary text-white rounded-xl shadow-lg shadow-primary/20 font-bold text-base transition-all hover:scale-105 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                        <span className="material-symbols-outlined">
                            {uploading ? 'hourglass_empty' : 'analytics'}
                        </span>
                        {uploading ? 'Analyzing...' : `Analyze ${uploadType?.toUpperCase() || 'File'}`}
                    </button>
                </div>
            )}

            {status && !apiResponse && (
                <div className="mt-6 p-4 rounded-xl bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 text-yellow-800 dark:text-yellow-200 text-center">
                    {status}
                </div>
            )}

            {apiResponse && (
                <div className="mt-6 p-6 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Analysis Result</h3>
                    <pre className="text-sm text-gray-700 dark:text-gray-300 overflow-auto whitespace-pre-wrap">
                        {JSON.stringify(apiResponse, null, 2)}
                    </pre>
                </div>
            )}
        </div>
    )
}
