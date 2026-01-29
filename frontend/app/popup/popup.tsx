'use client'

import { useState, useEffect } from 'react'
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

    // load last result from storage
    useEffect(() => {
        chrome.storage.local.get(['lastResult', 'lastType'], (data: StorageData) => {
            if (data.lastResult) {
                setLastResult(data.lastResult)
                setLastType(data.lastType || null)
            }
        })

        // clear badge when popup opens
        chrome.action.setBadgeText({ text: '' })
    }, [])

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0] || null
        setFile(selected)

        if (selected) {
            // Detect file type
            const mimeType = selected.type
            if (mimeType.startsWith('text/') || mimeType === 'application/pdf') {
                setUploadType('text')
            } else if (mimeType.startsWith('image/')) {
                setUploadType('image')
            } else if (mimeType.startsWith('video')) {
                setUploadType('video')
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

            // save to storage
            await chrome.storage.local.set({
                lastResult: result,
                lastType: uploadType,
                timestamp: Date.now()
            })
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
        if (!label) return 'unknown'
        return label.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
    }

    const isAIGenerated = (result: AnalysisResult) => {
        return result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.prediction === 'Fake'
    }

    return (
        <div className="w-[450px] min-h-[500px] bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
                <h1 className="text-2xl font-bold mb-2">AI Content Detector</h1>
                <p className="text-blue-100 text-sm">
                    Right-click on text, images, or videos to analyze
                </p>
            </div>

            <div className="p-6 space-y-6">
                {/* Upload Section */}
                <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                    <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                        <span className="material-symbols-outlined">cloud_upload</span>
                        Or Upload a File
                    </h2>

                    <input
                        type="file"
                        onChange={handleFileChange}
                        accept=".txt,.md,.pdf,.jpg,.jpeg,.png,.gif,.bmp,.webp,.mp4,.webm,.mov,.avi"
                        className="block w-full text-sm text-gray-400
              file:mr-4 file:py-2 file:px-4
              file:rounded-lg file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-600 file:text-white
              hover:file:bg-blue-700
              file:cursor-pointer cursor-pointer"
                    />

                    {file && (
                        <div className="mt-4">
                            <p className="text-sm text-gray-400 mb-2">
                                Selected: <span className="text-white font-medium">{file.name}</span>
                            </p>
                            <button
                                onClick={handleUpload}
                                disabled={uploading}
                                className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold
                  disabled:opacity-50 disabled:cursor-not-allowed transition-colors
                  flex items-center justify-center gap-2"
                            >
                                <span className="material-symbols-outlined">
                                    {uploading ? 'hourglass_empty' : 'analytics'}
                                </span>
                                {uploading ? 'Analyzing...' : 'Analyze File'}
                            </button>
                        </div>
                    )}
                </div>

                {/* Results Section */}
                {lastResult && (
                    <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                            <span className="material-symbols-outlined">assessment</span>
                            Latest Analysis
                        </h2>

                        {lastResult.error ? (
                            <div className="bg-red-900/30 border border-red-700 rounded-lg p-4">
                                <p className="text-red-300">{lastResult.error}</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {/* Result Badge */}
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-gray-400">Result:</span>
                                    <span className={`px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1.5 ${isAIGenerated(lastResult)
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
                                    <div className="flex items-center justify-between text-sm mb-2">
                                        <span className="text-gray-400">Confidence:</span>
                                        <span className="font-semibold">{(lastResult.confidence * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-700 rounded-full h-2">
                                        <div
                                            className={`h-2 rounded-full ${isAIGenerated(lastResult) ? 'bg-red-500' : 'bg-green-500'
                                                }`}
                                            style={{ width: `${lastResult.confidence * 100}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Type Badge */}
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-gray-400">Type:</span>
                                    <span className="text-xs px-2 py-1 bg-gray-700 rounded">
                                        {lastType?.toUpperCase()}
                                    </span>
                                </div>

                                {/* Filename */}
                                {lastResult.filename && (
                                    <div className="text-xs text-gray-500 truncate">
                                        File: {lastResult.filename}
                                    </div>
                                )}

                                {/* Text preview */}
                                {lastResult.preview && (
                                    <div className="text-xs text-gray-500 bg-gray-900 p-2 rounded">
                                        {lastResult.preview}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Instructions */}
                {!lastResult && (
                    <div className="text-center py-8">
                        <div className="text-gray-500 mb-4">
                            <span className="material-symbols-outlined text-5xl">info</span>
                        </div>
                        <h3 className="font-semibold mb-2">How to Use</h3>
                        <ul className="text-sm text-gray-400 space-y-2 text-left max-w-xs mx-auto">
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
                        </ul>
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="border-t border-gray-700 p-4 text-center text-xs text-gray-500">
                Made with Next.js & Chrome Extensions API
            </div>
        </div>
    )
}