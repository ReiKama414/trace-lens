import {
  Camera as CameraIcon,
  CameraOff,
  FolderOpen,
  ImagePlus,
  Layers,
  Lock,
  LockOpen,
  Maximize,
  Minimize,
  Move,
  PenLine,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { camera, useApp, type Panel } from '../store'
import { pickImage } from '../lib/pick'
import { IconButton } from './ui'
import { AdjustPanel, CameraPanel, LinesPanel, TransformPanel, TorchIcon } from './panels/Panels'

const TABS: { id: Exclude<Panel, null>; label: string; icon: typeof Move }[] = [
  { id: 'transform', label: '位置', icon: Move },
  { id: 'adjust', label: '調整', icon: SlidersHorizontal },
  { id: 'lines', label: '線稿', icon: PenLine },
  { id: 'camera', label: '相機', icon: CameraIcon },
]

const TITLES: Record<Exclude<Panel, null>, string> = {
  transform: '圖片位置',
  adjust: '色彩調整',
  lines: '線稿提取',
  camera: '相機設定',
}

export function TopBar() {
  const name = useApp((s) => s.projectName)
  const setScreen = useApp((s) => s.setScreen)
  return (
    <header className="topbar">
      <div className="pill">
        <IconButton
          icon={FolderOpen}
          label="專案"
          onClick={() => useApp.setState({ screen: 'projects', panel: null })}
        />
        <button
          className="proj-name"
          onClick={() => useApp.setState({ screen: 'projects', panel: null })}
          aria-label="開啟專案清單"
        >
          {name || '尚未選擇圖片'}
        </button>
      </div>
      <div className="pill">
        <IconButton icon={ImagePlus} label="匯入圖片" onClick={pickImage} />
        <IconButton icon={Settings} label="設定" onClick={() => setScreen('settings')} />
      </div>
    </header>
  )
}

export function Rail() {
  const locked = useApp((s) => s.locked)
  const setLocked = useApp((s) => s.setLocked)
  const hasImage = useApp((s) => s.hasImage)
  const cam = useApp((s) => s.cam)
  const showToast = useApp((s) => s.showToast)
  const setImmersive = useApp((s) => s.setImmersive)
  return (
    <div className="rail">
      <button
        className={`rbtn ${locked ? 'on' : ''}`}
        aria-label={locked ? '解除圖層鎖定' : '鎖定圖層'}
        aria-pressed={locked}
        onClick={() => {
          if (!hasImage) return showToast('請先匯入圖片')
          setLocked(!locked)
          showToast(locked ? '圖層已解除鎖定' : '圖層已鎖定，雙指可調整相機變焦')
        }}
      >
        {locked ? <Lock size={22} strokeWidth={1.9} /> : <LockOpen size={22} strokeWidth={1.9} />}
      </button>
      <button
        className={`rbtn ${cam.torch ? 'on' : ''} ${cam.torchSupported ? '' : 'dim'}`}
        aria-label="手電筒"
        aria-pressed={cam.torch}
        onClick={async () => {
          if (cam.status !== 'live') return showToast('請先開啟相機')
          if (!cam.torchSupported) return showToast('此裝置或瀏覽器不支援手電筒')
          if (!(await camera.setTorch(!cam.torch))) showToast('無法切換手電筒')
        }}
      >
        <TorchIcon on={cam.torch} />
      </button>
      <button className="rbtn" aria-label="全螢幕描圖" onClick={() => setImmersive(true)}>
        <Maximize size={22} strokeWidth={1.9} />
      </button>
    </div>
  )
}

export function ImmersiveControls() {
  const locked = useApp((s) => s.locked)
  const setLocked = useApp((s) => s.setLocked)
  const setImmersive = useApp((s) => s.setImmersive)
  return (
    <div className="immersive-ctl">
      <button className="rbtn small" aria-label="退出全螢幕" onClick={() => setImmersive(false)}>
        <Minimize size={20} strokeWidth={1.9} />
      </button>
      <button
        className={`rbtn small ${locked ? 'on' : ''}`}
        aria-label={locked ? '解除圖層鎖定' : '鎖定圖層'}
        aria-pressed={locked}
        onClick={() => setLocked(!locked)}
      >
        {locked ? <Lock size={20} strokeWidth={1.9} /> : <LockOpen size={20} strokeWidth={1.9} />}
      </button>
    </div>
  )
}

export function BottomStack() {
  const panel = useApp((s) => s.panel)
  const setPanel = useApp((s) => s.setPanel)
  const opacity = useApp((s) => s.opacity)
  const setOpacity = useApp((s) => s.setOpacity)
  const hasImage = useApp((s) => s.hasImage)

  return (
    <div className="bottom">
      {panel && (
        <section className="sheet" aria-label={TITLES[panel]}>
          <div className="sheet-head">
            <h2>{TITLES[panel]}</h2>
            <IconButton icon={X} label="關閉面板" size={20} onClick={() => setPanel(null)} />
          </div>
          <div className="sheet-scroll">
            {panel === 'transform' && <TransformPanel />}
            {panel === 'adjust' && <AdjustPanel />}
            {panel === 'lines' && <LinesPanel />}
            {panel === 'camera' && <CameraPanel />}
          </div>
        </section>
      )}
      {hasImage && (
        <div className="pill opacity-bar">
          <Layers size={20} strokeWidth={1.9} aria-hidden="true" />
          <input
            type="range"
            className="range"
            aria-label="圖片透明度"
            min={5}
            max={100}
            value={Math.round(opacity * 100)}
            style={{ ['--pct' as string]: `${((Math.round(opacity * 100) - 5) / 95) * 100}%` }}
            onChange={(e) => setOpacity(Number(e.target.value) / 100)}
          />
          <output>{Math.round(opacity * 100)}%</output>
        </div>
      )}
      <nav className="pill dock" aria-label="工具">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${panel === t.id ? 'on' : ''}`}
            aria-pressed={panel === t.id}
            onClick={() => setPanel(panel === t.id ? null : t.id)}
          >
            <t.icon size={22} strokeWidth={1.9} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export function Center() {
  const cam = useApp((s) => s.cam)
  const hasImage = useApp((s) => s.hasImage)
  const ready = useApp((s) => s.ready)
  if (!ready) return null
  const camMsg: Partial<Record<typeof cam.status, { title: string; body: string; action?: string }>> = {
    idle: { title: '開啟相機', body: '允許使用後置相機，才能把圖片疊在紙張上描繪。', action: '開啟相機' },
    denied: {
      title: '相機權限被拒絕',
      body: '請在瀏覽器網址列或系統設定中允許相機權限，再按下重試。',
      action: '重試',
    },
    nodevice: {
      title: '找不到相機',
      body: '此裝置沒有可用的相機。你仍可使用圖片圖層，但無法疊在實體紙張上。',
      action: '重試',
    },
    insecure: {
      title: '需要安全連線',
      body: '相機只能在 HTTPS 或 localhost 下使用，請改用 HTTPS 網址開啟。',
    },
    unsupported: { title: '瀏覽器不支援相機', body: '請改用最新版的 Chrome、Safari 或 Edge。' },
    error: { title: '相機中斷', body: '相機串流發生問題，可能被其他 App 占用。', action: '重新啟動' },
  }
  const m = camMsg[cam.status]
  return (
    <div className="center-stack">
      {m && (
        <div className="card" role="status">
          <CameraOff size={28} strokeWidth={1.7} className="card-icon" />
          <h3>{m.title}</h3>
          <p>{m.body}</p>
          {m.action && (
            <button className="abtn primary" onClick={() => void camera.start()}>
              {m.action}
            </button>
          )}
        </div>
      )}
      {!hasImage && (
        <div className="card">
          <ImagePlus size={28} strokeWidth={1.7} className="card-icon" />
          <h3>匯入要描的圖片</h3>
          <p>選擇一張圖片，它會以半透明圖層疊在相機畫面上。</p>
          <button className="abtn primary" onClick={pickImage}>
            選擇圖片
          </button>
        </div>
      )}
    </div>
  )
}

export function Toast() {
  const toast = useApp((s) => s.toast)
  return (
    <div className="toast-wrap" aria-live="polite">
      {toast && (
        <div className="toast" key={toast.id}>
          {toast.text}
        </div>
      )}
    </div>
  )
}


