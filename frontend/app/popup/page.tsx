'use client'

import { useState, useEffect, useRef } from 'react'
import { analyzeFile } from '../../lib/api'
import type { AnalysisResult, MediaType } from '../../lib/types'

interface StorageData {
    lastResult?: AnalysisResult
    lastType?: MediaType
    timestamp?: number
}

export default function Popup() {
    const [lastResult, setLastResult] = useState<AnalysisResult | null>(null)
    const [lastType, setLastType] = useState<MediaType | null>(null)
    const [file, setFile] = useState<File | null>(null)
    const [uploading, setUploading] = useState(false)
    const [uploadType, setUploadType] = useState<MediaType | null>(null)
    const [showUpload, setShowUpload] = useState(false)
    
    const fileInputRef = useRef<HTMLInputElement>(null)

    // Load last result from storage
    useEffect(() => {
        chrome.storage.local.get(['lastResult', 'lastType'], (data: StorageData) => {
            if (data.lastResult) {
                setLastResult(data.lastResult)
                setLastType(data.lastType || null)
            }
        })

        // Clear badge when popup opens
        chrome.action.setBadgeText({ text: '' })
    }, [])

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (!selectedFile) return

        // File size limit (100MB)
        if (selectedFile.size > 100 * 1024 * 1024) {
            alert(`File too large (${(selectedFile.size / 1024 / 1024).toFixed(1)} MB). Max 100MB.`)
            return
        }

        setFile(selectedFile)

        // Auto-detect type
        const mimeType = selectedFile.type
        if (mimeType.startsWith('text/') || mimeType === 'application/pdf') {
            setUploadType('text')
        } else if (mimeType.startsWith('image/')) {
            setUploadType('image')
        } else if (mimeType.startsWith('video/')) {
            setUploadType('video')
        } else {
            // Fallback: check extension
            const ext = selectedFile.name.split('.').pop()?.toLowerCase()
            if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext || '')) {
                setUploadType('image')
            } else if (['mp4', 'webm', 'mov', 'avi'].includes(ext || '')) {
                setUploadType('video')
            } else if (['txt', 'md', 'pdf'].includes(ext || '')) {
                setUploadType('text')
            } else {
                setUploadType('image') // default fallback
            }
        }
    }

    const handleUpload = async () => {
        if (!file || !uploadType) return

        setUploading(true)
        try {
            const result = await analyzeFile(file, uploadType)
            setLastResult(result)
            setLastType(uploadType)

            // Save to storage
            await new Promise<void>((resolve) => {
                chrome.storage.local.set({
                    lastResult: result,
                    lastType: uploadType,
                    timestamp: Date.now()
                }, () => resolve())
            })

            // Clear file selection after success
            setTimeout(() => {
                setFile(null)
                setUploadType(null)
            }, 2000)

        } catch (error) {
            console.error('Upload failed:', error)
            setLastResult({
                success: false,
                filename: file.name,
                confidence: 0,
                probabilities: [],
                error: error instanceof Error ? error.message : 'Upload failed'
            })
        } finally {
            setUploading(false)
        }
    }

    const formatLabel = (label?: string) => {
        if (!label) return 'Unknown'
        return label.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
    }

    const isAIGenerated = (result: AnalysisResult) => {
        return result.predicted_label === 'ai_generated' ||
            result.predicted_label === 'ai' ||
            result.prediction === 'Fake'
    }

    const clearResult = () => {
        setLastResult(null)
        setLastType(null)
        chrome.storage.local.remove(['lastResult', 'lastType', 'timestamp'])
    }

    return (
        <div className="w-[500px] min-h-[400px] max-h-[600px] bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white overflow-y-auto">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-5 sticky top-0 z-10">
                <h1 className="text-xl font-bold mb-1">AI Content Detector</h1>
                <p className="text-blue-100 text-xs">
                    Right-click media or upload files manually
                </p>
            </div>

            <div className="p-5 space-y-4">
                {/* Toggle Upload Section */}
                <button
                    onClick={() => setShowUpload(!showUpload)}
                    className="w-full py-3 px-4 bg-gray-800 hover:bg-gray-700 rounded-lg font-semibold transition-colors flex items-center justify-between border border-gray-700"
                >
                    <span className="flex items-center gap-2">
                        <span className="material-symbols-outlined">cloud_upload</span>
                        Upload File Manually
                    </span>
                    <span className="material-symbols-outlined">
                        {showUpload ? 'expand_less' : 'expand_more'}
                    </span>
                </button>

                {/* Upload Section */}
                {showUpload && (
                    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700 space-y-3">
                        {/* File Input - styled as button */}
                        <div className="block">
                            <input
                                ref={fileInputRef}
                                type="file"
                                onChange={handleFileChange}
                                disabled={uploading}
                                accept=".txt,.md,.pdf,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi"
                                className="hidden"
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 border border-blue-500 cursor-pointer"
                            >
                                <span className="material-symbols-outlined">folder_open</span>
                                {uploading ? 'Loading...' : 'Choose File'}
                            </button>
                        </div>

                        {file && (
                            <div className="space-y-3">
                                <div className="text-sm text-gray-400 p-3 bg-gray-900/50 rounded-lg border border-gray-600">
                                    <div className="text-white font-medium truncate">{file.name}</div>
                                    <div className="flex items-center gap-3 mt-1 text-xs">
                                        <span className="px-2 py-1 bg-blue-900/50 rounded">
                                            {uploadType?.toUpperCase()}
                                        </span>
                                        <span>({(file.size / 1024).toFixed(1)} KB)</span>
                                    </div>
                                </div>
                                <button
                                    onClick={handleUpload}
                                    disabled={uploading}
                                    className="w-full py-2 px-4 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-semibold transition-colors flex items-center justify-center gap-2"
                                >
                                    <span className="material-symbols-outlined text-sm">
                                        {uploading ? 'hourglass_empty' : 'analytics'}
                                    </span>
                                    {uploading ? 'Analyzing...' : 'Analyze File'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Results Section */}
                {lastResult && (
                    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-base font-semibold flex items-center gap-2">
                                <span className="material-symbols-outlined text-lg">assessment</span>
                                Latest Result
                            </h2>
                            <button
                                onClick={clearResult}
                                className="text-xs text-gray-400 hover:text-white transition-colors p-1 hover:bg-gray-700 rounded"
                            >
                                Clear
                            </button>
                        </div>

                        {lastResult.error ? (
                            <div className="bg-red-900/30 border border-red-700 rounded-lg p-3">
                                <p className="text-red-300 text-sm">{lastResult.error}</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {/* Result Badge */}
                                <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-400">Result:</span>
                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                                        isAIGenerated(lastResult)
                                            ? 'bg-red-900/40 text-red-300 border border-red-700'
                                            : 'bg-green-900/40 text-green-300 border border-green-700'
                                    }`}>
                                        <span className="material-symbols-outlined text-sm">
                                            {isAIGenerated(lastResult) ? 'smart_toy' : 'person'}
                                        </span>
                                        {formatLabel(lastResult.predicted_label || lastResult.prediction)}
                                    </span>
                                </div>

                                {/* Confidence */}
                                <div>
                                    <div className="flex items-center justify-between text-xs mb-1">
                                        <span className="text-gray-400">Confidence:</span>
                                        <span className="font-semibold">{(lastResult.confidence * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-700 rounded-full h-1.5">
                                        <div
                                            className={`h-1.5 rounded-full transition-all ${
                                                isAIGenerated(lastResult) ? 'bg-red-500' : 'bg-green-500'
                                            }`}
                                            style={{ width: `${lastResult.confidence * 100}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Type Badge */}
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-gray-400">Type:</span>
                                    <span className="px-2 py-1 bg-gray-700 rounded">
                                        {lastType?.toUpperCase()}
                                    </span>
                                </div>

                                {/* Filename */}
                                {lastResult.filename && (
                                    <div className="text-xs text-gray-500 truncate">
                                        {lastResult.filename}
                                    </div>
                                )}

                                {/* Text preview */}
                                {lastResult.preview && (
                                    <div className="text-xs text-gray-400 bg-gray-900/50 p-2 rounded max-h-20 overflow-y-auto">
                                        {lastResult.preview}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Instructions (only show if no result) */}
                {!lastResult && !showUpload && (
                    <div className="text-center py-6">
                        <div className="text-gray-500 mb-3">
                            <span className="material-symbols-outlined text-4xl">info</span>
                        </div>
                        <h3 className="font-semibold mb-2 text-sm">How to Use</h3>
                        <ul className="text-xs text-gray-400 space-y-2 text-left max-w-xs mx-auto">
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-blue-400 text-sm mt-0.5">check_circle</span>
                                <span>Right-click selected text → "Analyze for AI"</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-purple-400 text-sm mt-0.5">check_circle</span>
                                <span>Right-click any image → "Check if AI-generated"</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-rose-400 text-sm mt-0.5">check_circle</span>
                                <span>Right-click any video → "Check if AI-generated"</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-green-400 text-sm mt-0.5">check_circle</span>
                                <span>Or click "Upload File Manually" above</span>
                            </li>
                        </ul>
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="border-t border-gray-700 p-3 text-center text-xs text-gray-500">
                Made with Next.js & Chrome Extensions API
            </div>
        </div>
    )
}
