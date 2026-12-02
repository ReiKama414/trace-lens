export type LineColor = 'ink' | 'white' | 'pink' | 'blue'

export interface LineParams {
  enabled: boolean
  sensitivity: number // 0..100
  smooth: number // 0..4  (blur radius before edge detection)
  thickness: number // 0..3
  color: LineColor
}

export interface ProcessParams {
  gray: boolean
  invert: boolean
  brightness: number // -100..100
  contrast: number // -100..100
  removeWhite: boolean
  line: LineParams
}

export const DEFAULT_PROCESS: ProcessParams = {
  gray: false,
  invert: false,
  brightness: 0,
  contrast: 0,
  removeWhite: false,
  line: { enabled: false, sensitivity: 55, smooth: 1, thickness: 1, color: 'ink' },
}

export const LINE_COLORS: Record<LineColor, [number, number, number]> = {
  ink: [46, 40, 56],
  white: [255, 255, 255],
  pink: [226, 120, 164],
  blue: [84, 140, 214],
}

export function isIdentity(p: ProcessParams): boolean {
  return (
    !p.gray && !p.invert && p.brightness === 0 && p.contrast === 0 && !p.removeWhite && !p.line.enabled
  )
}

/** Render `src` through the pipeline into `dst` at `scale` (0<scale<=1). */
export function processImage(
  src: HTMLCanvasElement,
  p: ProcessParams,
  scale: number,
  dst: HTMLCanvasElement,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(src.width * scale))
  const h = Math.max(1, Math.round(src.height * scale))
  if (dst.width !== w || dst.height !== h) {
    dst.width = w
    dst.height = h
  }
  const ctx = dst.getContext('2d', { willReadFrequently: true })!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, w, h)
  const img = ctx.getImageData(0, 0, w, h)
  adjustPixels(img, p)
  if (p.line.enabled) lineArt(img, p.line, scale)
  else if (p.removeWhite) knockOutWhite(img)
  ctx.putImageData(img, 0, 0)
  return dst
}

function adjustPixels(img: ImageData, p: ProcessParams) {
  if (!p.gray && !p.invert && p.brightness === 0 && p.contrast === 0) return
  const lut = new Uint8ClampedArray(256)
  const b = p.brightness * 2.55
  const c = p.contrast * 2.55
  const f = (259 * (c + 255)) / (255 * (259 - c))
  for (let i = 0; i < 256; i++) lut[i] = f * (i - 128) + 128 + b
  const d = img.data
  const { gray, invert } = p
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i]
    let g = d[i + 1]
    let bl = d[i + 2]
    if (gray) {
      r = g = bl = 0.299 * r + 0.587 * g + 0.114 * bl
    }
    r = lut[r | 0]
    g = lut[g | 0]
    bl = lut[bl | 0]
    if (invert) {
      r = 255 - r
      g = 255 - g
      bl = 255 - bl
    }
    d[i] = r
    d[i + 1] = g
    d[i + 2] = bl
  }
}

function knockOutWhite(img: ImageData) {
  const d = img.data
  const t = 205
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 3
    if (lum > t) d[i + 3] = d[i + 3] * Math.max(0, (255 - lum) / (255 - t))
  }
}

function boxBlur(src: Float32Array, W: number, H: number, r: number): Float32Array {
  if (r < 1) return src
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  const inv = 1 / (2 * r + 1)
  for (let y = 0; y < H; y++) {
    const row = y * W
    let acc = 0
    for (let k = -r; k <= r; k++) acc += src[row + Math.min(W - 1, Math.max(0, k))]
    for (let x = 0; x < W; x++) {
      tmp[row + x] = acc * inv
      acc += src[row + Math.min(W - 1, x + r + 1)] - src[row + Math.max(0, x - r)]
    }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(H - 1, Math.max(0, k)) * W + x]
    for (let y = 0; y < H; y++) {
      out[y * W + x] = acc * inv
      acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]
    }
  }
  return out
}

function dilate(a: Float32Array, W: number, H: number, r: number): Float32Array {
  if (r < 1) return a
  const tmp = new Float32Array(a.length)
  const out = new Float32Array(a.length)
  for (let y = 0; y < H; y++) {
    const row = y * W
    for (let x = 0; x < W; x++) {
      let m = 0
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(W - 1, x + r)
      for (let k = x0; k <= x1; k++) if (a[row + k] > m) m = a[row + k]
      tmp[row + x] = m
    }
  }
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r)
    const y1 = Math.min(H - 1, y + r)
    for (let x = 0; x < W; x++) {
      let m = 0
      for (let k = y0; k <= y1; k++) if (tmp[k * W + x] > m) m = tmp[k * W + x]
      out[y * W + x] = m
    }
  }
  return out
}

/** Non-AI line extraction: blur -> Sobel gradient -> soft threshold -> optional dilation. */
function lineArt(img: ImageData, lp: LineParams, scale: number) {
  const { width: W, height: H, data } = img
  const n = W * H
  let lum: Float32Array = new Float32Array(n)
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    const a = data[i + 3] / 255
    const inv = 255 * (1 - a)
    lum[j] = 0.299 * (data[i] * a + inv) + 0.587 * (data[i + 1] * a + inv) + 0.114 * (data[i + 2] * a + inv)
  }
  const blurR = Math.round(lp.smooth * scale)
  if (blurR >= 1) {
    lum = boxBlur(lum, W, H, blurR)
    lum = boxBlur(lum, W, H, blurR)
  }
  let alpha: Float32Array = new Float32Array(n)
  const t = 0.5 - 0.47 * (lp.sensitivity / 100)
  const lo = t * 0.7
  const span = t * 0.6 + 0.001
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      const tl = lum[i - W - 1]
      const tc = lum[i - W]
      const tr = lum[i - W + 1]
      const ml = lum[i - 1]
      const mr = lum[i + 1]
      const bl = lum[i + W - 1]
      const bc = lum[i + W]
      const br = lum[i + W + 1]
      const gx = tr + 2 * mr + br - (tl + 2 * ml + bl)
      const gy = bl + 2 * bc + br - (tl + 2 * tc + tr)
      const m = Math.sqrt(gx * gx + gy * gy) / 1020
      let s = (m - lo) / span
      s = s < 0 ? 0 : s > 1 ? 1 : s
      alpha[i] = s * s * (3 - 2 * s)
    }
  }
  const dr = Math.round(lp.thickness * Math.max(scale, 0.5))
  alpha = dilate(alpha, W, H, dr)
  const [cr, cg, cb] = LINE_COLORS[lp.color]
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    data[i] = cr
    data[i + 1] = cg
    data[i + 2] = cb
    data[i + 3] = alpha[j] * 255
  }
}

export function cameraFilterCss(f: {
  gray: boolean
  invert: boolean
  brightness: number
  contrast: number
}): string {
  const parts: string[] = []
  if (f.gray) parts.push('grayscale(1)')
  if (f.invert) parts.push('invert(1)')
  if (f.brightness !== 0) parts.push(`brightness(${(1 + f.brightness / 100).toFixed(2)})`)
  if (f.contrast !== 0) parts.push(`contrast(${(1 + f.contrast / 100).toFixed(2)})`)
  return parts.length ? parts.join(' ') : 'none'
}
