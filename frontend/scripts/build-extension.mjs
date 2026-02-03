import fs from 'fs'
import path from 'path'
import url from 'url'
import { execSync } from 'child_process'
import * as esbuild from 'esbuild'

const __filename = url.fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const outDir = path.join(__dirname, '../out')
const extensionDir = path.join(__dirname, '../extension')

async function build() {
    console.log('Building Chrome Extension...\n')

    execSync('next build', { stdio: 'inherit' })

    console.log('\n Cleaning extension directory...')
    fs.rmSync(extensionDir, { recursive: true, force: true })
    fs.mkdirSync(extensionDir, { recursive: true })

    console.log('Bundling service worker...')
    try {
        await esbuild.build({
            entryPoints: ['src/background/service-worker.ts'],
            bundle: true,
            outfile: path.join(extensionDir, 'service-worker.js'),
            platform: "browser",
            target: "es2020",
            format: "esm",
            external: [],
            define: {
                'process.env.API_TEXT': JSON.stringify(process.env.API_TEXT || 'http://localhost:8000/api_text/detect-text/'),
                'process.env.API_IMAGE': JSON.stringify(process.env.API_IMAGE || 'http://localhost:8000/api_image/classify-image/'),
                'process.env.API_VIDEO': JSON.stringify(process.env.API_VIDEO || 'http://localhost:8000/api_video/classify-video/'),
            },
        })
        console.log('Service worker bundled')
    } catch (error) {
        console.error('Service worker bundling failed:', error)
        process.exit(1)
    }

    // Bundle content script
    console.log('Bundling content script')
    try {
        await esbuild.build({
            entryPoints: ['src/content/content-script.ts'],
            bundle: true,
            outfile: path.join(extensionDir, 'content-script.js'),
            platform: 'browser',
            target: 'es2020',
            format: 'iife',
        })
        console.log('Content script bundled')
    } catch (error) {
        console.error('Content script bundling failed:', error)
        process.exit(1)
    }

    const popupHtmlSrc = path.join(outDir, 'popup/page.html')
    const popupHtmlDest = path.join(extensionDir, 'popup.html')
    if (fs.existsSync(popupHtmlSrc)) {
        fs.copyFileSync(popupHtmlSrc, popupHtmlDest)
        console.log('Copied popup.html')
    } else {
        console.error('popup/page.html not found in out/')
        process.exit(1)
    }

    const nextSrc = path.join(outDir, '_next')
    const nextDest = path.join(extensionDir, '_next')
    if (fs.existsSync(nextSrc)) {
        fs.cpSync(nextSrc, nextDest, { recursive: true })
        console.log('Copied _next assets')
    } else {
        console.warn('_next directory not found')
    }

    const manifestSrc = path.join(__dirname, '../public/manifest.json')
    const manifestDest = path.join(extensionDir, 'manifest.json')
    if (fs.existsSync(manifestSrc)) {
        fs.copyFileSync(manifestSrc, manifestDest)
        console.log('Copied manifest.json')
    } else {
        console.error('manifest.json not found')
        process.exit(1)
    }

    const iconsSrc = path.join(__dirname, '../public/icons')
    const iconsDest = path.join(extensionDir, 'icons')
    if (fs.existsSync(iconsSrc)) {
        fs.mkdirSync(iconsDest, { recursive: true })
        fs.cpSync(iconsSrc, iconsDest, { recursive: true })
        console.log('Copied icons')
    } else {
        console.error('icons directory not found')
        process.exit(1)
    }

    console.log('\nExtension built successfully!\n')
    console.log('Extension contents:')
    const files = fs.readdirSync(extensionDir)
    files.forEach(file => {
        const filePath = path.join(extensionDir, file)
        const isDir = fs.lstatSync(filePath).isDirectory()
        console.log(`${isDir ? 'folder' : 'file'} ${file}`)
    })
}
build().catch(err => {
    console.error('Build failed:', err)
    process.exit(1)
})