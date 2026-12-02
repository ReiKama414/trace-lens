import { useState, useSyncExternalStore } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera as CameraIcon,
  FlipHorizontal2,
  FlipVertical2,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Maximize,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SwitchCamera,
  ZoomIn,
  ZoomOut,
  Undo2,
} from 'lucide-react'
import { camera, engine, useApp } from '../../store'
import { DEFAULT_PROCESS, type LineColor } from '../../lib/imageProcessing'
import { ActionButton, Segmented, Slider, Toggle } from '../ui'

function useEngineVersion() {
  return useSyncExternalStore(
    (cb) => engine.subscribe(cb),
    () => engine.version,
  )
}

const PCT_MIN = 8
const PCT_MAX = 1600
const toLog = (pct: number) => (Math.log(pct / PCT_MIN) / Math.log(PCT_MAX / PCT_MIN)) * 1000
const fromLog = (v: number) => PCT_MIN * Math.pow(PCT_MAX / PCT_MIN, v / 1000)

export function TransformPanel() {
  useEngineVersion()
  const t = engine.t
  const pct = Math.round((t.scale / (engine.fitScale || 1)) * 100)
  let deg = Math.round((t.rot * 180) / Math.PI) % 360
  if (deg > 180) deg -= 360
  if (deg < -180) deg += 360
  const rotate = (d: number) => engine.setTransform({ rot: t.rot + (d * Math.PI) / 180 })
  const nudge = (dx: number, dy: number) => engine.nudge(dx, dy)

  return (
    <div className="panel-body">
      <Slider
        label="縮放"
        value={Math.round(toLog(Math.max(PCT_MIN, Math.min(PCT_MAX, pct))))}
        min={0}
        max={1000}
        step={1}
        format={() => `${pct}%`}
        onChange={(v) => engine.setTransform({ scale: (fromLog(v) / 100) * engine.fitScale })}
        onReset={() => engine.fitToView()}
      />
      <Slider
        label="旋轉"
        value={deg}
        min={-180}
        max={180}
        format={(v) => `${v}°`}
        onChange={(v) => engine.setTransform({ rot: (v * Math.PI) / 180 })}
        onReset={() => engine.setTransform({ rot: 0 })}
      />
      <div className="row four">
        <ActionButton icon={RotateCcw} onClick={() => rotate(-90)}>
          -90°
        </ActionButton>
        <ActionButton icon={RotateCcw} onClick={() => rotate(-1)}>
          -1°
        </ActionButton>
        <ActionButton icon={RotateCw} onClick={() => rotate(1)}>
          +1°
        </ActionButton>
        <ActionButton icon={RotateCw} onClick={() => rotate(90)}>
          +90°
        </ActionButton>
      </div>
      <div className="row">
        <ActionButton
          icon={FlipVertical2}
          active={t.flipX}
          onClick={() => engine.setTransform({ flipX: !t.flipX })}
        >
          水平鏡像
        </ActionButton>
        <ActionButton
          icon={FlipHorizontal2}
          active={t.flipY}
          onClick={() => engine.setTransform({ flipY: !t.flipY })}
        >
          垂直鏡像
        </ActionButton>
      </div>
      <div className="row">
        <ActionButton icon={Maximize} onClick={() => engine.fitToView()}>
          符合畫面
        </ActionButton>
        <ActionButton icon={Undo2} onClick={() => engine.resetView()}>
          重設位置
        </ActionButton>
      </div>
      <div className="nudge" aria-label="微調位置">
        <span className="field-head">
          <span>微調位置</span>
        </span>
        <div className="nudge-pad">
          <button aria-label="上移" onClick={() => nudge(0, -2)}>
            <ArrowUp size={18} />
          </button>
          <button aria-label="左移" onClick={() => nudge(-2, 0)}>
            <ArrowLeft size={18} />
          </button>
          <button aria-label="下移" onClick={() => nudge(0, 2)}>
            <ArrowDown size={18} />
          </button>
          <button aria-label="右移" onClick={() => nudge(2, 0)}>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}

export function AdjustPanel() {
  const [target, setTarget] = useState<'image' | 'camera'>('image')
  const adjust = useApp((s) => s.adjust)
  const cam = useApp((s) => s.camFilters)
  const setAdjust = useApp((s) => s.setAdjust)
  const setCam = useApp((s) => s.setCamFilters)
  const hasImage = useApp((s) => s.hasImage)
  const isImg = target === 'image'
  const v = isImg ? adjust : cam
  const set = isImg ? setAdjust : setCam
  const reset = () =>
    isImg
      ? setAdjust({ gray: false, invert: false, brightness: 0, contrast: 0, removeWhite: false })
      : setCam({ gray: false, invert: false, brightness: 0, contrast: 0 })

  return (
    <div className="panel-body">
      <Segmented
        value={target}
        onChange={setTarget}
        options={[
          { value: 'image', label: '圖片', icon: ImageIcon },
          { value: 'camera', label: '相機畫面', icon: CameraIcon },
        ]}
      />
      {isImg && !hasImage && <p className="note">尚未匯入圖片，調整會在匯入後套用。</p>}
      <div className="row two">
        <Toggle label="灰階" checked={v.gray} onChange={(g) => set({ gray: g })} />
        <Toggle label="反色" checked={v.invert} onChange={(g) => set({ invert: g })} />
      </div>
      <Slider
        label="亮度"
        value={v.brightness}
        min={-100}
        max={100}
        format={(n) => (n > 0 ? `+${n}` : `${n}`)}
        onChange={(n) => set({ brightness: n })}
        onReset={() => set({ brightness: 0 })}
      />
      <Slider
        label="對比"
        value={v.contrast}
        min={-100}
        max={100}
        format={(n) => (n > 0 ? `+${n}` : `${n}`)}
        onChange={(n) => set({ contrast: n })}
        onReset={() => set({ contrast: 0 })}
      />
      {isImg && (
        <Toggle
          label="去除白底"
          hint="讓圖片中接近白色的區域變透明"
          checked={adjust.removeWhite}
          onChange={(g) => setAdjust({ removeWhite: g })}
        />
      )}
      <div className="row">
        <ActionButton icon={RefreshCw} onClick={reset}>
          還原
        </ActionButton>
      </div>
    </div>
  )
}

const LINE_SWATCH: { value: LineColor; label: string; css: string }[] = [
  { value: 'ink', label: '墨色', css: '#2E2838' },
  { value: 'white', label: '白色', css: '#FFFFFF' },
  { value: 'pink', label: '粉色', css: '#E278A4' },
  { value: 'blue', label: '藍色', css: '#548CD6' },
]

export function LinesPanel() {
  const line = useApp((s) => s.adjust.line)
  const setLine = useApp((s) => s.setLine)
  const hasImage = useApp((s) => s.hasImage)
  const def = DEFAULT_PROCESS.line
  return (
    <div className="panel-body">
      <Toggle
        label="線稿提取"
        hint="以邊緣偵測將圖片轉為線條，完全在裝置本機運算"
        checked={line.enabled}
        disabled={!hasImage}
        onChange={(e) => setLine({ enabled: e })}
      />
      <div className={line.enabled ? '' : 'disabled'}>
        <Slider
          label="線條靈敏度"
          value={line.sensitivity}
          min={0}
          max={100}
          format={(n) => `${n}`}
          onChange={(n) => setLine({ sensitivity: n })}
          onReset={() => setLine({ sensitivity: def.sensitivity })}
        />
        <Slider
          label="雜訊平滑"
          value={line.smooth}
          min={0}
          max={4}
          step={1}
          onChange={(n) => setLine({ smooth: n })}
          onReset={() => setLine({ smooth: def.smooth })}
        />
        <Slider
          label="線條粗細"
          value={line.thickness}
          min={0}
          max={3}
          step={1}
          onChange={(n) => setLine({ thickness: n })}
          onReset={() => setLine({ thickness: def.thickness })}
        />
        <div className="field">
          <span className="field-head">
            <span>線條顏色</span>
          </span>
          <div className="swatches" role="radiogroup" aria-label="線條顏色">
            {LINE_SWATCH.map((s) => (
              <button
                key={s.value}
                role="radio"
                aria-checked={line.color === s.value}
                aria-label={s.label}
                className={line.color === s.value ? 'on' : ''}
                style={{ ['--sw' as string]: s.css }}
                onClick={() => setLine({ color: s.value })}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function CameraPanel() {
  const cam = useApp((s) => s.cam)
  const showToast = useApp((s) => s.showToast)
  const live = cam.status === 'live'
  const zoomLabel = `${cam.zoom.toFixed(1)}x`
  const quick = [1, 2, 3].filter((z) => z >= cam.zoomMin && z <= cam.zoomMax)

  return (
    <div className="panel-body">
      <Slider
        label={cam.zoomMode === 'hardware' ? '相機變焦' : '相機變焦（數位）'}
        value={cam.zoom}
        min={cam.zoomMin}
        max={cam.zoomMax}
        step={Math.min(0.1, cam.zoomStep)}
        format={() => zoomLabel}
        onChange={(z) => camera.setZoom(z)}
        onReset={() => camera.setZoom(cam.zoomMin)}
      />
      <div className="row">
        <ActionButton icon={ZoomOut} disabled={!live} onClick={() => camera.zoomBy(1 / 1.25)}>
          縮小
        </ActionButton>
        {quick.map((z) => (
          <ActionButton key={z} disabled={!live} onClick={() => camera.setZoom(z)}>
            {z}x
          </ActionButton>
        ))}
        <ActionButton icon={ZoomIn} disabled={!live} onClick={() => camera.zoomBy(1.25)}>
          放大
        </ActionButton>
      </div>
      {cam.zoomMode === 'digital' && (
        <p className="note">此裝置的瀏覽器未提供光學變焦，已改用數位變焦（畫質會略降）。</p>
      )}
      <Toggle
        label="手電筒"
        hint={cam.torchSupported ? '補光讓紙張線條更清楚' : '此裝置或瀏覽器不支援手電筒'}
        checked={cam.torch}
        disabled={!live || !cam.torchSupported}
        onChange={async (on) => {
          const ok = await camera.setTorch(on)
          if (!ok) showToast('無法切換手電筒')
        }}
      />
      <div className="row">
        <ActionButton
          icon={SwitchCamera}
          disabled={!live && cam.status !== 'error'}
          onClick={() => void camera.toggleFacing()}
        >
          {cam.facing === 'environment' ? '切換前鏡頭' : '切換後鏡頭'}
        </ActionButton>
        <ActionButton icon={RefreshCw} onClick={() => void camera.start()}>
          重新啟動相機
        </ActionButton>
      </div>
    </div>
  )
}

export function TorchIcon({ on }: { on: boolean }) {
  return on ? <Flashlight size={22} strokeWidth={1.9} /> : <FlashlightOff size={22} strokeWidth={1.9} />
}
