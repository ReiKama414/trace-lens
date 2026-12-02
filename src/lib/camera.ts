export type CamStatus =
  | 'idle'
  | 'starting'
  | 'live'
  | 'denied'
  | 'nodevice'
  | 'insecure'
  | 'unsupported'
  | 'error'

export type Facing = 'environment' | 'user'

export interface CamInfo {
  status: CamStatus
  zoomMode: 'hardware' | 'digital'
  zoomMin: number
  zoomMax: number
  zoomStep: number
  zoom: number
  torchSupported: boolean
  torch: boolean
  facing: Facing
  deviceCount: number
}

type ZoomCaps = { min: number; max: number; step?: number }
type ExtCaps = MediaTrackCapabilities & { zoom?: ZoomCaps; torch?: boolean; focusMode?: string[] }

const DIGITAL_MAX = 6

export class CameraController {
  readonly video = document.createElement('video')
  info: CamInfo = {
    status: 'idle',
    zoomMode: 'digital',
    zoomMin: 1,
    zoomMax: DIGITAL_MAX,
    zoomStep: 0.1,
    zoom: 1,
    torchSupported: false,
    torch: false,
    facing: 'environment',
    deviceCount: 0,
  }
  onChange?: (info: CamInfo) => void

  private stream: MediaStream | null = null
  private track: MediaStreamTrack | null = null
  private zoomApplying = false
  private zoomPending: number | null = null
  private startToken = 0

  constructor() {
    const v = this.video
    v.muted = true
    v.autoplay = true
    v.playsInline = true
    v.setAttribute('playsinline', '')
    v.setAttribute('webkit-playsinline', '')
    v.disablePictureInPicture = true
    v.className = 'cam-video'
  }

  private set(patch: Partial<CamInfo>) {
    this.info = { ...this.info, ...patch }
    this.onChange?.(this.info)
  }

  static get supported() {
    return !!navigator.mediaDevices?.getUserMedia
  }

  async permissionState(): Promise<PermissionState | 'unknown'> {
    try {
      const r = await navigator.permissions.query({ name: 'camera' as PermissionName })
      return r.state
    } catch {
      return 'unknown'
    }
  }

  async start(facing: Facing = this.info.facing): Promise<void> {
    if (!window.isSecureContext) return this.set({ status: 'insecure' })
    if (!CameraController.supported) return this.set({ status: 'unsupported' })
    const token = ++this.startToken
    this.stopTracks()
    this.set({ status: 'starting', facing, torch: false })
    let stream: MediaStream | null = null
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 },
          },
        })
      } catch (err) {
        const name = (err as DOMException).name
        if (name === 'OverconstrainedError' || name === 'TypeError') {
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true })
        } else throw err
      }
    } catch (err) {
      if (token !== this.startToken) return
      const name = (err as DOMException).name
      if (name === 'NotAllowedError' || name === 'SecurityError') this.set({ status: 'denied' })
      else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') this.set({ status: 'nodevice' })
      else this.set({ status: 'error' })
      return
    }
    if (token !== this.startToken) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    this.stream = stream
    this.track = stream.getVideoTracks()[0]
    this.track.addEventListener('ended', () => {
      if (this.track && token === this.startToken) this.set({ status: 'error' })
    })
    this.video.srcObject = stream
    try {
      await this.video.play()
    } catch {
      /* autoplay is muted+inline; ignore */
    }
    const caps = (this.track.getCapabilities?.() ?? {}) as ExtCaps
    let devices = 0
    try {
      devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length
    } catch {
      /* ignore */
    }
    const hw = caps.zoom && caps.zoom.max > caps.zoom.min
    this.video.style.transform = ''
    this.set({
      status: 'live',
      zoomMode: hw ? 'hardware' : 'digital',
      zoomMin: hw ? caps.zoom!.min : 1,
      zoomMax: hw ? caps.zoom!.max : DIGITAL_MAX,
      zoomStep: hw ? caps.zoom!.step || 0.1 : 0.1,
      zoom: hw ? caps.zoom!.min : 1,
      torchSupported: !!caps.torch,
      torch: false,
      deviceCount: devices,
    })
    if (caps.focusMode?.includes('continuous')) {
      this.track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {})
    }
  }

  private stopTracks() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.track = null
    this.video.srcObject = null
  }

  stop() {
    this.startToken++
    this.stopTracks()
    this.set({ status: 'idle', torch: false })
  }

  /** Called when the page becomes visible again. */
  async resume() {
    if (this.info.status !== 'live' && this.info.status !== 'error') return
    const dead = !this.track || this.track.readyState === 'ended'
    if (dead) {
      await this.start(this.info.facing)
      return
    }
    if (this.video.paused) {
      try {
        await this.video.play()
      } catch {
        /* ignore */
      }
    }
  }

  async toggleFacing() {
    await this.start(this.info.facing === 'environment' ? 'user' : 'environment')
  }

  setZoom(z: number) {
    const { zoomMin, zoomMax, zoomMode } = this.info
    z = Math.min(zoomMax, Math.max(zoomMin, z))
    this.set({ zoom: z })
    if (zoomMode === 'digital') {
      this.video.style.transform = z === 1 ? '' : `scale(${z})`
      return
    }
    this.zoomPending = z
    if (this.zoomApplying) return
    this.zoomApplying = true
    const run = async () => {
      while (this.zoomPending !== null && this.track) {
        const v = this.zoomPending
        this.zoomPending = null
        try {
          await this.track.applyConstraints({ advanced: [{ zoom: v } as MediaTrackConstraintSet] })
        } catch {
          /* ignore */
        }
      }
      this.zoomApplying = false
    }
    void run()
  }

  zoomBy(k: number) {
    this.setZoom(this.info.zoom * k)
  }

  async setTorch(on: boolean): Promise<boolean> {
    if (!this.track || !this.info.torchSupported) return false
    try {
      await this.track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
      this.set({ torch: on })
      return true
    } catch {
      this.set({ torch: false })
      return false
    }
  }

  setFilter(css: string) {
    this.video.style.filter = css
  }
}
