/// <reference types="chrome"/>

import { analyzeText, analyzeImage, analyzeVideo, analyzeImageBase64, analyzeVideoBase64 } from "../../lib/api";

chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: 'analyze-text',
        title: 'Analyze selected text for AI',
        contexts: ['selection'],
    })

    chrome.contextMenus.create({
        id: 'analyze-media',
        title: 'Check if AI-generated',
        contexts: ['image', 'video'],
    })

    console.log('AI Detector Extension: Context menus created')
})

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    console.log('Context menu clicked:', info.menuItemId, '| srcUrl:', info.srcUrl)

    try {
        let result
        let mediaType = ''

        switch (info.menuItemId) {
            // Text
            case 'analyze-text':
                if (info.selectionText) {
                    setBadge('...', '#3B82F6')
                    result = await analyzeText(info.selectionText)
                    mediaType = 'text'
                }
                break
            
            // image/video
            case 'analyze-media':
                if (!info.srcUrl || !tab?.id) break

                setBadge('...', '#3B82F6')
                // Determine if this is a video or image based on URL
                const isVideoUrl = /\.(mp4|webm|mov|avi|mpeg|ogg|ogv)(\?.*)?$/i.test(info.srcUrl)

                // if it's a direct fetchable URL, fetch directly
                if (isDirectUrl(info.srcUrl)) {
                    if (isVideoUrl) {
                        result = await analyzeVideo(info.srcUrl)
                        mediaType = 'video'
                    } else {
                        result = await analyzeImage(info.srcUrl)
                        mediaType = 'image'
                    }
                } else {
                    // Blob / file / data URL -> Ask content script to capture
                    const captured = await requestContentScriptCapture(tab.id, info.srcUrl, isVideoUrl ? 'video' : 'image')

                    if (!captured.success) {
                        showNotification('Capture Failed', captured.error || 'Could not capture media')
                        setBadge('|', '#EF4444')
                        return
                    }

                    if (captured.mimeType?.startsWith('image/')){
                        // Either an image of vide0 frame captured as image
                        result = await analyzeImageBase64(
                            captured.data!,
                            captured.mimeType,
                            isVideoUrl ? 'video-frame.png' : 'captured-image.png'
                        )
                        mediaType = isVideoUrl ? 'video (frame)' : ' image'
                    } else if (isVideoUrl) {
                        result = await analyzeVideoBase64(
                            captured.data!,
                            captured.mimeType || 'video/mp4',
                            'captured-video.mp4'
                        )
                        mediaType = 'video'
                    } else {
                        result = await analyzeImageBase64(
                            captured.data!,
                            captured.mimeType || 'image/png',
                            'captured-image.png'
                        )
                        mediaType = 'image'
                    }

                    // // Convert base64 back to a file and send to backend
                    // const file = base64ToFile(
                    //     captured.data!,
                    //     captured.mimeType || (isVideoUrl ? 'video/mp4' : 'image/png'),
                    //     isVideoUrl ? 'captured-video.mp4' : 'captured-image.png'
                    // )

                    // // if content script captured a frame from streamed video,
                    // // the mimetype will be image/png -> send to image classifier
                    // if (captured.mimeType?.startsWith('image/') && isVideoUrl) {
                    //     console.log('Streamed video: sending captured frame to image classifier')
                    //     result = await analyzeImage(URL.createObjectURL(file))
                    //     mediaType = 'video (frame)'
                    // } else if (isVideoUrl) {
                    //     result = await analyzeVideo(URL.createObjectURL(file))
                    //     mediaType = 'video'
                    // } else {
                    //     result = await analyzeImage(URL.createObjectURL(file))
                    //     mediaType = 'image'
                    // }
                }
                break
        }

        // common result handling
        if (result) {
            const isAI = result.predicted_label === 'AI Generated' || result.prediction === 'AI Generated' || result.prediction === 'Fake'
            
            setBadge(isAI ? 'AI' : 'OK', isAI ? '#EF4444' : '#10B981')

            const titles: Record<string, string> = {
                'text': 'Text Analysis Complete',
                'image': 'Image Analysis Complete',
                'video': 'Video Analysis Complete',
                'video (frame)': 'Video Analysis Complete (frame)',
            }

            showNotification(
                titles[mediaType] || 'Analysis Complete',
                `Result: ${result.predicted_label || result.prediction}\nConfidence: ${(result.confidence * 100).toFixed(1)}%`
            )

            // clear badge after 5 seconds
            setTimeout(() => setBadge('', '#000000'), 5000)
        }
    } catch (error) {
        console.error('Analysis failed:', error)
        setBadge('!', '#EF4444')
        showNotification(
            'Analysis Failed',
            error instanceof Error ? error.message : 'Unknown error occurred'
        )
        setTimeout(() => setBadge('', '#000000'), 5000)
    }
})

// Helper: Check if URL can be fetched directly
function isDirectUrl(url: string): boolean {
    return url.startsWith('http://') || url.startsWith('https://')
}

// Helper: Ask content script to capture media
function requestContentScriptCapture(tabId: number, srcUrl: string, mediaType: string): Promise<{ success: boolean; data?: string; mimeType?: string; error?: string }> {
    return new Promise((resolve) => {
        chrome.tabs.sendMessage(
            tabId,
            { type: 'CAPTURE_MEDIA', srcUrl, mediaType },
            (response) => {
                // if content script isn't injected or deosn't respond
                if (chrome.runtime.lastError || !response) {
                    resolve({
                        success: false,
                        error: 'Content Script not available on this page. Try refreshing.'
                    })
                    return
                }
                resolve(response)
            }
        )
    })
}

// // Helper: Convert base64 string to a File object
// function base64ToFile(base64: string, mimeType: string, filename: string): File {
//     const binaryString = atob(base64)
//     const bytes = new Uint8Array(binaryString.length)
//     for (let i = 0; i < binaryString.length; i++) {
//         bytes[i] = binaryString.charCodeAt(i)
//     }
//     const blob = new Blob([bytes], { type: mimeType })
//     return new File([blob], filename, { type: mimeType })
// }

// Helper: Set extension badge
function setBadge(text: string, color: string): void {
    chrome.action.setBadgeText({ text })
    chrome.action.setBadgeBackgroundColor({ color })
}

// Helper: show a notification
function showNotification(title: string, message: string): void {
    chrome.notifications.create({
        type: 'basic',
        iconUrl:chrome.runtime.getURL('icons/icon-48.png'),
        title,
        message,
    })
}

// clear badge hen popup opens
chrome.action.onClicked.addListener(() => {
    chrome.action.setBadgeText({ text: '' })
})

// create context menus when extension is installed
// chrome.runtime.onInstalled.addListener(() => {
//     // Text selection context menu
//     chrome.contextMenus.create({
//         id: 'analyze-text',
//         title: 'Analyze selected text for AI',
//         contexts: ['selection'],
//     })

//     // Media context menu (both image and video)
//     chrome.contextMenus.create({
//         id: 'analyze-media',
//         title: 'Check if AI-generated (image/video)',
//         contexts: ['image', 'video'],
//     })

//     // Image context menu
//     // chrome.contextMenus.create({
//     //     id: 'analyze-image',
//     //     title: 'Check if image is AI-generated',
//     //     contexts: ['image'],
//     // })

//     // Video context menu
//     // chrome.contextMenus.create({
//     //     id: 'analyze-video',
//     //     title: 'Check if Video is AI-generated',
//     //     contexts: ['video'],
//     // })

//     console.log('AI Detector Extension: Context menus created')
// })

// // Handle context menu clicks
// chrome.contextMenus.onClicked.addListener(async (info, tab) => {
//     console.log('Full info:', info)
//     console.log('mediaType:', info.mediaType)

//     try {
//         let result
//         let mediaType = ''

//         switch (info.menuItemId) {
//             case 'analyze-text':
//                 if (info.selectionText) {
//                     chrome.action.setBadgeText({ text: '...' })
//                     chrome.action.setBadgeBackgroundColor({ color: '#3B82F6' })

//                     result = await analyzeText(info.selectionText)
//                     mediaType = 'text'
//                 }
//                 break
            
//             case 'analyze-media':
//                 if (info.srcUrl) {
//                     // skip blob urls (Youtube, canvas videos etc)
//                     if (info.srcUrl.startsWith('blob:') || info.srcUrl.startsWith('file:')) {
//                         chrome.notifications.create({
//                             type: 'basic',
//                             iconUrl: 'icons/icon-48.png',
//                             title: 'Unsupported URL',
//                             message: 'Cannot analyze such URLs. Try direct MP4 links.'
//                         })
//                         return
//                     }

//                     // Double-check with URL extension for extra reliability
//                     const url = info.srcUrl.toLowerCase()
//                     const isVideoUrl = url.match(/\.(mp4|webm|mov|avi|mpeg|ogg)$/i)
                    
//                     if (isVideoUrl) {
//                         console.log('Detected video')
//                         result = await analyzeVideo(info.srcUrl)
//                         mediaType = 'video'
//                     } else {
//                         console.log('Detected image')
//                         result = await analyzeImage(info.srcUrl)
//                         mediaType = 'image'
//                     }
//                 }
//                 break
//         }

//         // Common result handling
//         if (result) {
//             await chrome.storage.local.set({
//                 lastResult: result,
//                 lastType: mediaType,
//                 timestamp: Date.now(),
//             })

//             const isAI = result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.prediction == 'Fake'

//             chrome.action.setBadgeText({ text: isAI ? 'AI' : 'OK' })
//             chrome.action.setBadgeBackgroundColor({ color: isAI ? '#EF4444' : '#10B981' })

//             // Type specific notification
//             const titles = {
//                 text: 'Text analysis complete',
//                 image: 'Image analysis complete',
//                 video: 'Video analysis complete'
//             }

//             chrome.notifications.create({
//                 type: 'basic',
//                 iconUrl: 'icons/icon-48.png',
//                 title: (titles as any)[mediaType] || 'Analysis Complete',
//                 message: `Result: ${result.predicted_label || result.prediction}\nConfidence: ${(result.confidence * 100).toFixed(1)}%`,
//             })
//         }
//     } catch (error) {
//         console.error('Analysis failed:', error)
//         chrome.action.setBadgeText({ text: '!' })
//         chrome.action.setBadgeBackgroundColor({ color: '#EF4444' })
//         chrome.notifications.create({
//             type: 'basic',
//             iconUrl: 'icons/icon-48.png',
//             title: 'Analysis failed',
//             message: error instanceof Error ? error.message : 'Unknown error occurred'
//         })
//     }
// })

// Handle context menu clicks
// chrome.contextMenus.onClicked.addListener(async (info, tab) => {
//     console.log('Context menu clicked:', info.menuItemId)

//     try {
//         let result

//         switch (info.menuItemId) {
//             case 'analyze-text':
//                 if (info.selectionText) {
//                     // show loading notification
//                     chrome.action.setBadgeText({ text: '...' })
//                     chrome.action.setBadgeBackgroundColor({ color: '#3B82F6' })

//                     result = await analyzeText(info.selectionText)

//                     // store result for popup to display
//                     await chrome.storage.local.set({
//                         lastResult: result,
//                         lastType: 'text',
//                         timestamp: Date.now()
//                     })

//                     // update badge with result
//                     const isAI = result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.predicted_label === 'Fake'

//                     chrome.action.setBadgeText({ text: isAI ? 'AI' : 'OK' })
//                     chrome.action.setBadgeBackgroundColor({
//                         color: isAI ? '#EF4444' : '#10B981'
//                     })

//                     // show notification
//                     chrome.notifications.create({
//                         type: 'basic',
//                         iconUrl: 'icons/icon48.png',
//                         title: 'Text Analysis complete',
//                         message: `Result: ${result.predicted_label || result.prediction}\nConfidence: ${(result.confidence * 100).toFixed(1)}%`,
//                     })
//                 }
//                 break
            
//                 case 'analyze-image':
//                     if (info.srcUrl) {
//                         chrome.action.setBadgeText({ text: '...' })
//                         chrome.action.setBadgeBackgroundColor({ color: '#3B82F6' })

//                         result = await analyzeImage(info.srcUrl)

//                         await chrome.storage.local.set({
//                             lastResult: result,
//                             lastType: 'image',
//                             timestamp: Date.now()
//                         })

//                         const isAIImage = result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.prediction === 'Fake'

//                         chrome.action.setBadgeText({ text: isAIImage ? 'AI' : 'OK' })
//                         chrome.action.setBadgeBackgroundColor({ color: isAIImage ? '#EF4444' : '#10B981' })

//                         chrome.notifications.create({
//                             type: 'basic',
//                             iconUrl: 'icons/icon48.png',
//                             title: 'Image Analysis Complete',
//                             message: `Result: ${result.predicted_label || result.prediction}\nConfidence: ${(result.confidence * 100).toFixed(1)}%`, 
//                         })
//                     }
//                     break
                
//                 case 'analyze-video':
//                     if (info.srcUrl) {
//                         chrome.action.setBadgeText({ text: '...' })
//                         chrome.action.setBadgeBackgroundColor({ color: '#3B82F^' })

//                         result = await analyzeVideo(info.srcUrl)

//                         await chrome.storage.local.set({
//                             lastResult: result,
//                             lastType: 'video',
//                             timestamp: Date.now()
//                         })

//                         const isAIVideo = result.predicted_label === 'ai_generated' || result.predicted_label == 'ai' || result.prediction == 'Fake'

//                         chrome.action.setBadgeText({ text: isAIVideo ? 'AI' : 'OK' })
//                         chrome.action.setBadgeBackgroundColor({ color: isAIVideo ? '#EF4444' : '#10B981' })

//                         chrome.notifications.create({
//                             type: 'basic',
//                             iconUrl: 'icons/icon48.png',
//                             title: 'Video Analysis Complete',
//                             message: `Result: ${result.prediction}\nConfidence: ${(result.confidence * 100).toFixed(1)}`,
//                         })
//                     }
//                     break
//         }
//     } catch (error) {
//         console.error('Analysis failed:', error)

//         chrome.action.setBadgeText({ text: '!' })
//         chrome.action.setBadgeBackgroundColor({ color: '#EF4444' })

//         chrome.notifications.create({
//             type: 'basic',
//             iconUrl: 'icons/icon48.png',
//             title: 'Analysis Failed',
//             message: error instanceof Error ? error.message : 'Unknown error occurred',
//         })
//     }
// })

// clear badge when popup is opened
// chrome.action.onClicked.addListener(() => {
//     chrome.action.setBadgeText({ text: '' })
// })
