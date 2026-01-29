import fs from 'fs'
import path from 'path'
import url from 'url'

const __filename = url.fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const outDir = path.join(__dirname, '../out')
const extensionDir = path.join(__dirname, '../extension')

// Clean extension dir
fs.rmSync(extensionDir, { recursive: true, force: true })
fs.mkdirSync(extensionDir, { recursive: true })

// 1) popup.html from out/popup/page.html
const popupHtmlSrc = path.join(outDir, 'popup/page.html')
const popupHtmlDest = path.join(extensionDir, 'popup.html')
if (fs.existsSync(popupHtmlSrc)) {
  fs.copyFileSync(popupHtmlSrc, popupHtmlDest)
  console.log('✓ Created popup.html')
} else {
  console.error('✗ out/popup/page.html not found')
}

// 2) copy _next assets
const nextSrc = path.join(outDir, '_next')
const nextDest = path.join(extensionDir, '_next')
if (fs.existsSync(nextSrc)) {
  fs.cpSync(nextSrc, nextDest, { recursive: true })
  console.log('✓ Copied _next assets')
}

// 3) copy manifest.json
const manifestSrc = path.join(__dirname, '../public/manifest.json')
const manifestDest = path.join(extensionDir, 'manifest.json')
if (fs.existsSync(manifestSrc)) {
  fs.copyFileSync(manifestSrc, manifestDest)
  console.log('✓ Copied manifest.json')
}

// 4) copy icons
const iconsSrc = path.join(__dirname, '../public/icons')
const iconsDest = path.join(extensionDir, 'icons')
if (fs.existsSync(iconsSrc)) {
  fs.mkdirSync(iconsDest, { recursive: true })
  fs.cpSync(iconsSrc, iconsDest, { recursive: true })
  console.log('✓ Copied icons')
}

console.log('✅ Extension folder ready at ./extension')