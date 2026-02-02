import config from './config'
import type { MediaType, AnalysisResult } from './types'

export async function analyzeText(text: string): Promise<AnalysisResult> {
    try {
        // create a text file from the string
        const blob = new Blob([text], { type: 'text/plain' })
        const file = new File([blob], 'selected-text.txt', { type: 'text/plain' })

        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(config.api.text, {
            method: 'POST',
            body: formData,
        })

        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed')
        }

        return data
    } catch (error) {
        console.error('Text analysis error:', error)
        throw error
    }
}

export async function analyzeImage(imageUrl: string): Promise<AnalysisResult> {
    try {
        // Fetch the image from the URL
        const imageResponse = await fetch(imageUrl)
        const blob = await imageResponse.blob()

        // extract filename from URL
        const filename = imageUrl.split('/').pop() || 'image.jpg'
        const file = new File([blob], filename, { type: blob.type })

        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(config.api.image, {
            method: 'POST',
            body: formData,
        })

        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed')
        }

        return data
    } catch (error) {
        console.error('Image analysis error:', error)
        throw error
    }
}

export async function analyzeVideo(videoUrl: string): Promise<AnalysisResult> {
    try {
        // fetch the video from the URL
        const videoResponse = await fetch(videoUrl)
        const blob = await videoResponse.blob()

        // Extract filename from URL
        const filename = videoUrl.split('/').pop() || 'video.mp4'
        const file = new File([blob], filename, { type: blob.type })

        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(config.api.video, {
            method: 'POST',
            body: formData,
        })

        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed')
        }

        return data
    } catch (error) {
        console.error('Video analysis error:', error)
        throw error
    }
}

export async function analyzeFile(file: File, type: MediaType): Promise<AnalysisResult> {
    const apiUrl = config.api[type]

    try {
        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(apiUrl, {
            method: 'POST',
            body: formData,
        })

        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed')
        }

        return data
    } catch (error) {
        console.error(`${type} analysis error:`, error)
        throw error
    }
}

// Accept base64 data from content script
export async function analyzeImageBase64(
    base64Data: string,
    mimeType: string,
    filename: string = 'captured-image.png'
): Promise<AnalysisResult> {
    try {
        // convert base64 to blob
        const binaryString = atob(base64Data)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i)
        }
        const blob = new Blob([bytes], { type: mimeType })
        const file = new File([blob], filename, { type: mimeType })

        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(config.api.image, {
            method: 'POST',
            body: formData,
        })

        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed')
        }

        return data
    } catch (error) {
        console.error('Image base64 analysis error:', error)
        throw error
    }
}

export async function analyzeVideoBase64(
    base64Data: string,
    mimeType: string,
    filename: string = 'captured-video.mp4'
): Promise<AnalysisResult> {
    try {
        // convert base64 to blob
        const binaryString = atob(base64Data)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i)
        }
        const blob = new Blob([bytes], { type: mimeType })
        const file = new File([blob], filename, { type: mimeType })

        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch(config.api.video, {
            method: 'POST',
            body: formData,
        })

        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed')
        }
        
        return data
    } catch (error) {
        console.error('Video base64 analysis error:', error)
        throw error
    }
}