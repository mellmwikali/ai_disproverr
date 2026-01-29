export const config = {
    api: {
        text: process.env.API_TEXT || 'http://127.0.0.1:8000/api_text/detect-text/',
        image: process.env.API_IMAGE || 'http://127.0.0.1:8000/api_image/classify-image/',
        video: process.env.API_VIDEO || 'http://127.0.0.1:8000/api_video/classify-video/',
    },
    maxFileSize: {
        text: 10 * 1024 * 1024,
        image: 20 * 1024 * 1024,
        video: 100 * 1024 * 1024,
    }
}

export default config