import { DEFAULT_PROCESS, isIdentity, processImage, type ProcessParams } from './imageProcessing'

export interface Transform {
  x: number // offset of image centre from viewport centre (px)
  y: number
  scale: number // screen px per image px
  rot: number // radians, screen space
  flipX: boolean
  flipY: boolean
}

const MAX_EDGE = 1920
const MIN_REL = 0.08
const MAX_REL = 16

/**
 * Imperative overlay engine. All gesture handling and drawing happens here,
 * outside React, so the camera preview and canvas never wait on a render.
 */
export class TraceEngine {
  t: Transform = { x: 0, y: 0, scale: 1, rot: 0, flipX: false, flipY: false }
  opacity = 0.5
  locked = false
  fitScale = 1
  lw = 0
  lh = 0
  onCommit?: () => void
  onLockedPinch?: (k: number) => void

  private container: HTMLElement | null = null
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private ro: ResizeObserver | null = null
  private w = 0
  private h = 0
  private dpr = 1
  private src: HTMLCanvasElement | null = null
  private out: HTMLCanvasElement | null = null
  private work = document.createElement('canvas')
  private params: ProcessParams = DEFAULT_PROCESS
  private raf = 0
  private settleTimer = 0
  private commitTimer = 0
  private pointers = new Map<number, { x: number; y: number }>()
  private prev: { mx: number; my: number; d: number; a: number } | null = null
  private listeners = new Set<() => void>()
  private cleanups: Array<() => void> = []

  get hasImage() {
    return !!this.src
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  version = 0

  private emit() {
    this.version++
    this.listeners.forEach((f) => f())
  }

  attach(container: HTMLElement, canvas: HTMLCanvasElement) {
    this.detach()
    this.container = container
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: true })
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions,
    ) => {
      container.addEventListener(type, fn as EventListener, opts)
      this.cleanups.push(() => container.removeEventListener(type, fn as EventListener, opts))
    }
    on('pointerdown', this.onDown)
    on('pointermove', this.onMove)
    on('pointerup', this.onUp)
    on('pointercancel', this.onUp)
    on('lostpointercapture', this.onUp)
    on('wheel', this.onWheel, { passive: false })
    // Keep the browser from scrolling / rubber-banding / pinch-zooming the page.
    on('touchmove', (e) => e.preventDefault(), { passive: false })
    on('contextmenu', (e) => e.preventDefault())
    for (const type of ['gesturestart', 'gesturechange', 'gestureend'] as const) {
      const fn = (e: Event) => e.preventDefault()
      container.addEventListener(type, fn)
      this.cleanups.push(() => container.removeEventListener(type, fn))
    }
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(container)
    this.resize()
  }

  detach() {
    this.cleanups.forEach((f) => f())
    this.cleanups = []
    this.ro?.disconnect()
    this.ro = null
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.pointers.clear()
    this.prev = null
  }

  resize() {
    if (!this.container || !this.canvas) return
    const r = this.container.getBoundingClientRect()
    const w = Math.max(1, Math.round(r.width))
    const h = Math.max(1, Math.round(r.height))
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    if (w === this.w && h === this.h && dpr === this.dpr) return
    const first = this.w === 0
    const oldFit = this.fitScale
    this.w = w
    this.h = h
    this.dpr = dpr
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    if (this.src) {
      this.fitScale = this.computeFit()
      // Rotating the device changes the aspect ratio; keep the image the same
      // size relative to the viewport so it never ends up off-screen.
      if (!first && oldFit > 0) {
        const k = this.fitScale / oldFit
        this.t.scale *= k
        this.t.x *= k
        this.t.y *= k
      }
    }
    this.invalidate()
    this.emit()
  }

  private computeFit() {
    if (!this.lw || !this.lh) return 1
    return Math.min((this.w * 0.88) / this.lw, (this.h * 0.62) / this.lh)
  }

  /** Decode a blob, build the working bitmap (<=1920px) and show it. */
  async loadBlob(blob: Blob, transform?: Transform): Promise<void> {
    const url = URL.createObjectURL(blob)
    try {
      const img = new Image()
      img.decoding = 'async'
      img.src = url
      await img.decode()
      const nw = img.naturalWidth
      const nh = img.naturalHeight
      if (!nw || !nh) throw new Error('empty image')
      const k = Math.min(1, MAX_EDGE / Math.max(nw, nh))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(nw * k))
      c.height = Math.max(1, Math.round(nh * k))
      const cx = c.getContext('2d')!
      cx.imageSmoothingQuality = 'high'
      cx.drawImage(img, 0, 0, c.width, c.height)
      this.src = c
      this.lw = c.width
      this.lh = c.height
    } finally {
      URL.revokeObjectURL(url)
    }
    this.fitScale = this.computeFit()
    if (transform) this.t = { ...transform }
    else this.t = { x: 0, y: 0, scale: this.fitScale, rot: 0, flipX: false, flipY: false }
    this.rebuild(1)
    this.invalidate()
    this.emit()
  }

  clearImage() {
    this.src = null
    this.out = null
    this.lw = this.lh = 0
    this.invalidate()
    this.emit()
  }

  /** Small PNG thumbnail of the working bitmap. */
  async thumbnail(max = 240): Promise<Blob | null> {
    if (!this.src) return null
    const k = Math.min(1, max / Math.max(this.src.width, this.src.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(this.src.width * k))
    c.height = Math.max(1, Math.round(this.src.height * k))
    const cx = c.getContext('2d')!
    cx.fillStyle = '#ffffff'
    cx.fillRect(0, 0, c.width, c.height)
    cx.drawImage(this.src, 0, 0, c.width, c.height)
    return new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.8))
  }

  setOpacity(v: number) {
    this.opacity = v
    this.invalidate()
  }

  setLocked(v: boolean) {
    this.locked = v
    if (v) {
      this.pointers.clear()
      this.prev = null
    }
  }

  setParams(p: ProcessParams) {
    this.params = p
    if (!this.src) return
    cancelAnimationFrame(this.raf)
    this.raf = requestAnimationFrame(() => {
      this.rebuild(0.5)
      this.draw()
    })
    clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => {
      this.rebuild(1)
      this.invalidate()
    }, 220)
  }

  private rebuild(scale: number) {
    if (!this.src) return
    if (isIdentity(this.params)) {
      this.out = this.src
      return
    }
    this.out = processImage(this.src, this.params, scale, this.work)
  }

  // ---- transform helpers -------------------------------------------------

  setTransform(patch: Partial<Transform>, commit = true) {
    this.t = { ...this.t, ...patch }
    this.clampScale()
    this.invalidate()
    this.emit()
    if (commit) this.scheduleCommit()
  }

  private clampScale() {
    const lo = this.fitScale * MIN_REL
    const hi = this.fitScale * MAX_REL
    this.t.scale = Math.min(hi, Math.max(lo, this.t.scale))
  }

  /** Scale / rotate about a viewport point, keeping that point fixed. */
  zoomAbout(px: number, py: number, k: number, dRot = 0) {
    const old = this.t.scale
    this.t.scale = old * k
    this.clampScale()
    const kk = this.t.scale / old
    const cx = this.w / 2 + this.t.x
    const cy = this.h / 2 + this.t.y
    const dx = cx - px
    const dy = cy - py
    const cos = Math.cos(dRot)
    const sin = Math.sin(dRot)
    this.t.x = px + kk * (dx * cos - dy * sin) - this.w / 2
    this.t.y = py + kk * (dx * sin + dy * cos) - this.h / 2
    this.t.rot += dRot
  }

  resetView() {
    this.setTransform({ x: 0, y: 0, scale: this.fitScale, rot: 0 })
  }

  fitToView() {
    this.setTransform({ x: 0, y: 0, scale: this.fitScale })
  }

  nudge(dx: number, dy: number) {
    this.setTransform({ x: this.t.x + dx, y: this.t.y + dy })
  }

  private scheduleCommit() {
    clearTimeout(this.commitTimer)
    this.commitTimer = window.setTimeout(() => this.onCommit?.(), 250)
  }

  // ---- pointer gestures --------------------------------------------------

  private rel(e: PointerEvent | WheelEvent) {
    const r = this.container!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  private measure() {
    const pts = [...this.pointers.values()]
    if (pts.length === 0) {
      this.prev = null
      return
    }
    const a = pts[0]
    const b = pts[1]
    if (!b) {
      this.prev = { mx: a.x, my: a.y, d: 0, a: 0 }
      return
    }
    this.prev = {
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2,
      d: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      a: Math.atan2(b.y - a.y, b.x - a.x),
    }
  }

  private onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    try {
      this.container!.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    this.pointers.set(e.pointerId, this.rel(e))
    this.measure()
  }

  private onMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return
    this.pointers.set(e.pointerId, this.rel(e))
    const prev = this.prev
    if (!prev) return
    const pts = [...this.pointers.values()]
    if (pts.length === 1) {
      const p = pts[0]
      if (!this.locked) {
        this.t.x += p.x - prev.mx
        this.t.y += p.y - prev.my
        this.invalidate()
        this.emit()
      }
      prev.mx = p.x
      prev.my = p.y
      return
    }
    const [a, b] = pts
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const d = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const k = d / prev.d
    let da = ang - prev.a
    if (da > Math.PI) da -= Math.PI * 2
    else if (da < -Math.PI) da += Math.PI * 2
    if (this.locked) {
      this.onLockedPinch?.(k)
    } else {
      // Apply scale+rotation about the previous midpoint, then translate to the new one.
      this.zoomAbout(prev.mx, prev.my, k, da)
      this.t.x += mx - prev.mx
      this.t.y += my - prev.my
      this.invalidate()
      this.emit()
    }
    prev.mx = mx
    prev.my = my
    prev.d = d
    prev.a = ang
  }

  private onUp = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return
    try {
      this.container?.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    this.measure()
    if (this.pointers.size === 0 && !this.locked) this.scheduleCommit()
  }

  private onWheel = (e: WheelEvent) => {
    e.preventDefault()
    if (this.locked || !this.src) {
      if (this.locked) this.onLockedPinch?.(Math.exp(-e.deltaY * 0.0015))
      return
    }
    const p = this.rel(e)
    if (e.shiftKey || e.altKey) {
      this.zoomAbout(p.x, p.y, 1, ((e.deltaY || e.deltaX) * 0.12 * Math.PI) / 180)
    } else {
      this.zoomAbout(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))
    }
    this.invalidate()
    this.emit()
    this.scheduleCommit()
  }

  // ---- drawing -----------------------------------------------------------

  invalidate() {
    if (this.raf) return
    this.raf = requestAnimationFrame(() => {
      this.raf = 0
      this.draw()
    })
  }

  private draw() {
    const { ctx, canvas } = this
    if (!ctx || !canvas) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!this.out) return
    const t = this.t
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.globalAlpha = this.opacity
    ctx.translate(this.w / 2 + t.x, this.h / 2 + t.y)
    ctx.rotate(t.rot)
    ctx.scale(t.scale * (t.flipX ? -1 : 1), t.scale * (t.flipY ? -1 : 1))
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.out, -this.lw / 2, -this.lh / 2, this.lw, this.lh)
  }

  /** For diagnostics / QA. */
  get viewport() {
    return { w: this.w, h: this.h, dpr: this.dpr }
  }
}
