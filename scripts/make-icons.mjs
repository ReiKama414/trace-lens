import sharp from 'sharp'
import { mkdirSync, readFileSync } from 'node:fs'

const svg = readFileSync('public/favicon.svg', 'utf8')
const maskable = svg.replace(' rx="112"', '')
const out = 'public/icons/'
mkdirSync(out, { recursive: true })

await sharp(Buffer.from(svg)).resize(192, 192).png().toFile(out + 'icon-192.png')
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile(out + 'icon-512.png')
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile(out + 'maskable-512.png')
await sharp(Buffer.from(maskable)).resize(180, 180).png().toFile(out + 'apple-touch-icon.png')

const ogSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F7F3F6"/>
      <stop offset="0.55" stop-color="#F1C9DB"/>
      <stop offset="1" stop-color="#A99AD0"/>
    </linearGradient>
    <linearGradient id="badge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F1C9DB"/>
      <stop offset="1" stop-color="#A99AD0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="980" cy="90" r="180" fill="#FFFBFD" fill-opacity="0.28"/>
  <circle cx="120" cy="540" r="220" fill="#FFFBFD" fill-opacity="0.22"/>
  <rect x="96" y="165" width="300" height="300" rx="72" fill="url(#badge)"/>
  <circle cx="246" cy="315" r="86" fill="none" stroke="#FFFBFD" stroke-width="18"/>
  <circle cx="246" cy="315" r="46" fill="#FFFBFD" fill-opacity="0.35"/>
  <path d="M208 343C227 299 265 362 293 292" fill="none" stroke="#FFFBFD" stroke-width="14" stroke-linecap="round"/>
  <text x="460" y="290" fill="#3A3044" font-family="Segoe UI, Arial, sans-serif" font-size="72" font-weight="700">Trace Lens</text>
  <text x="460" y="370" fill="#5C5068" font-family="Segoe UI, Arial, sans-serif" font-size="34">Offline AR tracing PWA</text>
  <text x="460" y="430" fill="#7A6E86" font-family="Segoe UI, Arial, sans-serif" font-size="26">Camera overlay · local projects · installable</text>
</svg>`

await sharp(Buffer.from(ogSvg)).png().toFile('public/og.png')
console.log('icons + og ok')
