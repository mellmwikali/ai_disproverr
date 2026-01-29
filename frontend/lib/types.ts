export type MediaType = 'text' | 'image' | 'video'

export interface AnalysisResult {
    success: boolean
    filename: string
    predicted_class?: number
    predicted_label?: string
    prediction?: string
    confidence: number
    probabilities: number[] | { real?: number; fake?: number; ai?: number; human?: number }
    word_count?: number
    preview?: string
    error?: string
}

export interface AnalysisRequest {
    type: MediaType
    data: string | File
    filename?: string
}