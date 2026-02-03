/// <reference types="chrome"/>

/**
 * Content Script - Runs inside the webpage context.
 * 
 * Why this exists:
 * - Service workers CANNOT access blob URLs, canvas elements, or local files
 * - Content scripts run INSIDE the page, so they CAN access these things
 * - This acts as a bridge: Service Worker asks for data, Content Script grabs it
 */

// Listen for messages from the service worker
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Must return true to keep the channel open for async response
    if (message.type === 'CAPTURE_MEDIA') {
        handleCapture(message.srcUrl, message.mediaType).then(sendResponse)
        return true // Keep message channel open for async
    }
})

async function handleCapture(srcUrl: string, mediaType: string): Promise<{ success: boolean; data?: string; mimeType?: string; error?: string }> {
    try {
        switch (mediaType) {
            case 'image':
                return await captureImage(srcUrl)
            case 'video':
                return await captureVideo(srcUrl)
            default:
                return { success: false, error: `Unknown media type: ${mediaType}` }
        }
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Capture failed'
        }
    }
}

// ─────────────────────────────────────────────
// IMAGE CAPTURE
// Handles: blob URLs, data URLs, canvas, regular URLs
// ─────────────────────────────────────────────
async function captureImage(srcUrl: string): Promise<{ success: boolean; data?: string; mimeType?: string; error?: string }> {
    // Case 1: Data URL - already have the bytes
    if (srcUrl.startsWith('data:')) {
        const match = srcUrl.match(/^data:([^;]+);base64,(.+)$/)
        if (match) {
            return { success: true, data: match[2], mimeType: match[1] }
        }
        return { success: false, error: 'Invalid data URL format' }
    }

    // Case 2: Blob URL or regular URL - find the <img> element and draw to canvas
    const img = findImageElement(srcUrl)
    if (img) {
        return await imageElementToBase64(img)
    }

    // Case 3: Blob URL without matching element - try fetching directly
    // Content scripts CAN fetch blob URLs that belong to the same page
    if (srcUrl.startsWith('blob:') || srcUrl.startsWith('file:')) {
        try {
            const response = await fetch(srcUrl)
            const blob = await response.blob()
            const base64 = await blobToBase64(blob)
            return { success: true, data: base64, mimeType: blob.type || 'image/jpeg' }
        } catch {
            return { success: false, error: 'Failed to fetch blob/file URL. The resource may have been revoked.' }
        }
    }

    // Case 4: Regular URL - fetch and convert
    try {
        const response = await fetch(srcUrl)
        const blob = await response.blob()
        const base64 = await blobToBase64(blob)
        return { success: true, data: base64, mimeType: blob.type || 'image/jpeg' }
    } catch {
        return { success: false, error: 'Failed to fetch image from URL' }
    }
}

// ─────────────────────────────────────────────
// VIDEO CAPTURE
// Handles: blob URLs, streamed video, canvas, regular URLs
// ─────────────────────────────────────────────
async function captureVideo(srcUrl: string): Promise<{ success: boolean; data?: string; mimeType?: string; error?: string }> {
    // Case 1: Blob URL - content scripts CAN fetch these
    if (srcUrl.startsWith('blob:') || srcUrl.startsWith('file:')) {
        try {
            const response = await fetch(srcUrl)
            const blob = await response.blob()
            const base64 = await blobToBase64(blob)
            return { success: true, data: base64, mimeType: blob.type || 'video/mp4' }
        } catch {
            // Blob may have been revoked - fall through to frame capture
        }
    }

    // Case 2: Find the <video> element on the page
    const video = findVideoElement(srcUrl)
    if (video) {
        // Try to capture a single frame as an image for analysis
        // Full video capture from streamed sources is not feasible
        return await captureVideoFrame(video)
    }

    // Case 3: Direct URL - try fetching
    if (!srcUrl.startsWith('blob:') && !srcUrl.startsWith('file:')) {
        try {
            const response = await fetch(srcUrl)
            const blob = await response.blob()
            const base64 = await blobToBase64(blob)
            return { success: true, data: base64, mimeType: blob.type || 'video/mp4' }
        } catch {
            return { success: false, error: 'Failed to fetch video. Streamed/DRM-protected videos cannot be captured.' }
        }
    }

    return { success: false, error: 'Could not capture video. Streamed or DRM-protected videos cannot be analyzed.' }
}

// ─────────────────────────────────────────────
// HELPER: Find <img> element by src
// ─────────────────────────────────────────────
function findImageElement(srcUrl: string): HTMLImageElement | null {
    const images = document.querySelectorAll<HTMLImageElement>('img')
    for (const img of images) {
        if (img.src === srcUrl || img.getAttribute('src') === srcUrl) {
            return img
        }
    }
    return null
}

// ─────────────────────────────────────────────
// HELPER: Find <video> element by src
// ─────────────────────────────────────────────
function findVideoElement(srcUrl: string): HTMLVideoElement | null {
    const videos = document.querySelectorAll<HTMLVideoElement>('video')
    for (const video of videos) {
        // Match on video src or source child elements
        if (video.src === srcUrl || video.getAttribute('src') === srcUrl) {
            return video
        }
        const sources = video.querySelectorAll<HTMLSourceElement>('source')
        for (const source of sources) {
            if (source.src === srcUrl || source.getAttribute('src') === srcUrl) {
                return video
            }
        }
    }
    // If no match found, return the first video (YouTube often has no direct src match)
    return videos.length > 0 ? videos[0] : null
}

// ─────────────────────────────────────────────
// HELPER: Convert <img> element to base64 via canvas
// Works even for blob-sourced images
// ─────────────────────────────────────────────
async function imageElementToBase64(img: HTMLImageElement): Promise<{ success: boolean; data?: string; mimeType?: string; error?: string }> {
    // Wait for image to load if not already
    if (!img.complete) {
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve()
            img.onerror = () => reject(new Error('Image failed to load'))
            // Trigger reload if needed
            if (!img.src) reject(new Error('Image has no src'))
        })
    }

    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || img.width
    canvas.height = img.naturalHeight || img.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return { success: false, error: 'Failed to get canvas context' }

    ctx.drawImage(img, 0, 0)

    const mimeType = 'image/png'
    const dataUrl = canvas.toDataURL(mimeType)
    // Strip the "data:image/png;base64," prefix
    const base64 = dataUrl.split(',')[1]

    if (!base64) return { success: false, error: 'Failed to convert image to base64' }

    return { success: true, data: base64, mimeType }
}

// ─────────────────────────────────────────────
// HELPER: Capture a single frame from a <video> element
// This is a fallback for streamed videos where full capture isn't possible
// ─────────────────────────────────────────────
async function captureVideoFrame(video: HTMLVideoElement): Promise<{ success: boolean; data?: string; mimeType?: string; error?: string }> {
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || video.clientWidth || 640
    canvas.height = video.videoHeight || video.clientHeight || 360

    const ctx = canvas.getContext('2d')
    if (!ctx) return { success: false, error: 'Failed to get canvas context' }

    try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const mimeType = 'image/png'
        const dataUrl = canvas.toDataURL(mimeType)
        const base64 = dataUrl.split(',')[1]

        if (!base64 || base64 === '') {
            return { success: false, error: 'Video frame is blank. The video may be DRM-protected or not yet playing.' }
        }

        return {
            success: true,
            data: base64,
            mimeType,
            // Signal to service worker that this is a frame, not a full video
        }
    } catch (e) {
        if (e instanceof DOMException && e.name === 'InvalidStateError') {
            return { success: false, error: 'Video is not playing or has no frames to capture.' }
        }
        if (e instanceof DOMException && e.name === 'SecurityError') {
            return { success: false, error: 'Video cannot be accessed due to browser security restrictions (local/DRM/cross-origin).' }
        }
        return { success: false, error: 'Failed to capture video frame.' }
    }
}

// ─────────────────────────────────────────────
// HELPER: Convert a Blob to base64 string
// ─────────────────────────────────────────────
function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => {
            const result = reader.result as string
            // Strip "data:...;base64," prefix
            const base64 = result.split(',')[1]
            resolve(base64)
        }
        reader.onerror = () => reject(new Error('Failed to read blob'))
        reader.readAsDataURL(blob)
    })
}
