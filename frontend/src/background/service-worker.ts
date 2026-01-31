/// <reference types="chrome"/>

import { analyzeText, analyzeImage, analyzeVideo } from "../../lib/api";

// create context menus when extension is installed
chrome.runtime.onInstalled.addListener(() => {
    // Text selection context menu
    chrome.contextMenus.create({
        id: 'analyze-text',
        title: 'Analyze selected text for AI',
        contexts: ['selection'],
    })

    // Media context menu (both image and video)
    chrome.contextMenus.create({
        id: 'analyze-media',
        title: 'Check if AI-generated (image/video)',
        contexts: ['image', 'video'],
    })

    // Image context menu
    // chrome.contextMenus.create({
    //     id: 'analyze-image',
    //     title: 'Check if image is AI-generated',
    //     contexts: ['image'],
    // })

    // Video context menu
    // chrome.contextMenus.create({
    //     id: 'analyze-video',
    //     title: 'Check if Video is AI-generated',
    //     contexts: ['video'],
    // })

    console.log('AI Detector Extension: Context menus created')
})

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    console.log('Full info:', info)
    console.log('mediaType:', info.mediaType)

    try {
        let result
        let mediaType = ''

        switch (info.menuItemId) {
            case 'analyze-text':
                if (info.selectionText) {
                    chrome.action.setBadgeText({ text: '...' })
                    chrome.action.setBadgeBackgroundColor({ color: '#3B82F6' })

                    result = await analyzeText(info.selectionText)
                    mediaType = 'text'
                }
                break
            
            case 'analyze-media':
                if (info.srcUrl) {
                    // skip blob urls (Youtube, canvas videos etc)
                    if (info.srcUrl.startsWith('blob:') || info.srcUrl.startsWith('file:')) {
                        chrome.notifications.create({
                            type: 'basic',
                            iconUrl: 'icons/icon-48.png',
                            title: 'Unsupported URL',
                            message: 'Cannot analyze such URLs. Try direct MP4 links.'
                        })
                        return
                    }

                    // Double-check with URL extension for extra reliability
                    const url = info.srcUrl.toLowerCase()
                    const isVideoUrl = url.match(/\.(mp4|webm|mov|avi|mpeg|ogg)$/i)
                    
                    if (isVideoUrl) {
                        console.log('Detected video')
                        result = await analyzeVideo(info.srcUrl)
                        mediaType = 'video'
                    } else {
                        console.log('Detected image')
                        result = await analyzeImage(info.srcUrl)
                        mediaType = 'image'
                    }
                }
                break
        }

        // Common result handling
        if (result) {
            await chrome.storage.local.set({
                lastResult: result,
                lastType: mediaType,
                timestamp: Date.now(),
            })

            const isAI = result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.prediction == 'Fake'

            chrome.action.setBadgeText({ text: isAI ? 'AI' : 'OK' })
            chrome.action.setBadgeBackgroundColor({ color: isAI ? '#EF4444' : '#10B981' })

            // Type specific notification
            const titles = {
                text: 'Text analysis complete',
                image: 'Image analysis complete',
                video: 'Video analysis complete'
            }

            chrome.notifications.create({
                type: 'basic',
                iconUrl: 'icons/icon-48.png',
                title: (titles as any)[mediaType] || 'Analysis Complete',
                message: `Result: ${result.predicted_label || result.prediction}\nConfidence: ${(result.confidence * 100).toFixed(1)}%`,
            })
        }
    } catch (error) {
        console.error('Analysis failed:', error)
        chrome.action.setBadgeText({ text: '!' })
        chrome.action.setBadgeBackgroundColor({ color: '#EF4444' })
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon-48.png',
            title: 'Analysis failed',
            message: error instanceof Error ? error.message : 'Unknown error occurred'
        })
    }
})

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
chrome.action.onClicked.addListener(() => {
    chrome.action.setBadgeText({ text: '' })
})