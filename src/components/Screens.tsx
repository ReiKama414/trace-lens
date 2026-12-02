import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  Copy,
  Download,
  ImagePlus,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  Sun,
  Trash2,
} from 'lucide-react'
import { camera, duplicateProject, openProject, removeProject, renameProject, useApp, type Theme } from '../store'
import { listProjects, type ProjectRecord } from '../lib/db'
import { pickImage } from '../lib/pick'
import { wakeLockSupported } from '../lib/wakelock'
import { ActionButton, IconButton, Segmented, Toggle, useBackLayer } from './ui'

function Dialog({
  title,
  children,
  onClose,
}: {
  title: string
  children: React.ReactNode
  onClose: () => void
}) {
  useBackLayer(true, onClose)
  return (
    <div className="scrim" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

function fmt(ts: number) {
  return new Date(ts).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Thumb({ blob, alt }: { blob: Blob | null; alt: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url ? <img src={url} alt={alt} draggable={false} /> : <div className="thumb-empty" />
}

export function ProjectsScreen() {
  const [items, setItems] = useState<ProjectRecord[] | null>(null)
  const [renaming, setRenaming] = useState<ProjectRecord | null>(null)
  const [deleting, setDeleting] = useState<ProjectRecord | null>(null)
  const [name, setName] = useState('')
  const currentId = useApp((s) => s.projectId)
  const showToast = useApp((s) => s.showToast)
  const inputRef = useRef<HTMLInputElement>(null)

  const refresh = useCallback(async () => {
    try {
      setItems(await listProjects())
    } catch {
      setItems([])
      showToast('無法讀取專案資料')
    }
  }, [showToast])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (renaming) setTimeout(() => inputRef.current?.select(), 30)
  }, [renaming])

  return (
    <div className="screen" role="region" aria-label="專案">
      <header className="screen-head">
        <IconButton icon={ChevronLeft} label="返回" onClick={() => useApp.setState({ screen: 'stage' })} />
        <h1>專案</h1>
        <IconButton icon={ImagePlus} label="新增專案" onClick={pickImage} />
      </header>
      <div className="screen-body">
        {items === null ? null : items.length === 0 ? (
          <div className="empty">
            <ImagePlus size={32} strokeWidth={1.6} />
            <p>還沒有專案。匯入圖片後會自動儲存在這裡，離線也能開啟。</p>
            <button className="abtn primary" onClick={pickImage}>
              匯入圖片
            </button>
          </div>
        ) : (
          <ul className="grid">
            {items.map((p) => (
              <li key={p.id} className={`proj ${p.id === currentId ? 'cur' : ''}`}>
                <button
                  className="proj-open"
                  onClick={async () => {
                    if (await openProject(p.id)) useApp.setState({ screen: 'stage', panel: null })
                    else showToast('找不到這個專案的圖片')
                  }}
                >
                  <Thumb blob={p.thumb} alt={p.name} />
                </button>
                <div className="proj-meta">
                  <strong>{p.name}</strong>
                  <small>{fmt(p.updatedAt)}</small>
                </div>
                <div className="proj-actions">
                  <IconButton
                    icon={Pencil}
                    size={18}
                    label={`重新命名 ${p.name}`}
                    onClick={() => {
                      setName(p.name)
                      setRenaming(p)
                    }}
                  />
                  <IconButton
                    icon={Copy}
                    size={18}
                    label={`複製 ${p.name}`}
                    onClick={async () => {
                      await duplicateProject(p.id)
                      void refresh()
                    }}
                  />
                  <IconButton icon={Trash2} size={18} label={`刪除 ${p.name}`} onClick={() => setDeleting(p)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {renaming && (
        <Dialog title="重新命名" onClose={() => setRenaming(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              await renameProject(renaming.id, name)
              setRenaming(null)
              void refresh()
            }}
          >
            <input
              ref={inputRef}
              className="text-input"
              value={name}
              maxLength={40}
              aria-label="專案名稱"
              onChange={(e) => setName(e.target.value)}
            />
            <div className="dialog-actions">
              <ActionButton onClick={() => setRenaming(null)}>取消</ActionButton>
              <button type="submit" className="abtn primary">
                <span>儲存</span>
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {deleting && (
        <Dialog title="刪除專案" onClose={() => setDeleting(null)}>
          <p className="dialog-text">「{deleting.name}」及其圖片會從這台裝置永久刪除，無法復原。</p>
          <div className="dialog-actions">
            <ActionButton onClick={() => setDeleting(null)}>取消</ActionButton>
            <ActionButton
              tone="danger"
              icon={Trash2}
              onClick={async () => {
                const id = deleting.id
                setDeleting(null)
                await removeProject(id)
                void refresh()
              }}
            >
              刪除
            </ActionButton>
          </div>
        </Dialog>
      )}
    </div>
  )
}

interface InstallEvent extends Event {
  prompt(): Promise<void>
}
let installEvent: InstallEvent | null = null
const installListeners = new Set<() => void>()
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installEvent = e as InstallEvent
  installListeners.forEach((f) => f())
})
window.addEventListener('appinstalled', () => {
  installEvent = null
  installListeners.forEach((f) => f())
})

export function SettingsScreen() {
  const theme = useApp((s) => s.theme)
  const setTheme = useApp((s) => s.setTheme)
  const keepAwake = useApp((s) => s.keepAwake)
  const setKeep = useApp((s) => s.setKeepAwakePref)
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force((n) => n + 1)
    installListeners.add(f)
    return () => {
      installListeners.delete(f)
    }
  }, [])
  const standalone = matchMedia('(display-mode: standalone)').matches

  return (
    <div className="screen" role="region" aria-label="設定">
      <header className="screen-head">
        <IconButton icon={ChevronLeft} label="返回" onClick={() => useApp.setState({ screen: 'stage' })} />
        <h1>設定</h1>
        <span className="head-spacer" />
      </header>
      <div className="screen-body narrow">
        <section className="group">
          <h2>外觀</h2>
          <Segmented<Theme>
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: '跟隨系統', icon: Monitor },
              { value: 'light', label: '淺色', icon: Sun },
              { value: 'dark', label: '深色', icon: Moon },
            ]}
          />
        </section>
        <section className="group">
          <h2>描圖</h2>
          <Toggle
            label="螢幕恆亮"
            hint={wakeLockSupported ? '描圖時避免螢幕自動關閉' : '此瀏覽器不支援螢幕恆亮'}
            checked={keepAwake && wakeLockSupported}
            disabled={!wakeLockSupported}
            onChange={setKeep}
          />
          <div className="row">
            <ActionButton icon={RefreshCw} onClick={() => void camera.start()}>
              重新啟動相機
            </ActionButton>
          </div>
        </section>
        <section className="group">
          <h2>安裝與離線</h2>
          <p className="note">
            {standalone
              ? '已安裝為 App，所有功能皆可離線使用，資料只存在這台裝置。'
              : '可安裝到主畫面，安裝後所有功能皆可離線使用，資料只存在這台裝置。'}
          </p>
          {installEvent && (
            <div className="row">
              <ActionButton
                icon={Download}
                tone="primary"
                onClick={async () => {
                  await installEvent?.prompt()
                  installEvent = null
                  force((n) => n + 1)
                }}
              >
                安裝到主畫面
              </ActionButton>
            </div>
          )}
          {!installEvent && !standalone && (
            <p className="note">iOS 請用 Safari 的「分享」選單，選擇「加入主畫面」。</p>
          )}
        </section>
      </div>
    </div>
  )
}
