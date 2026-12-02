import { create } from 'zustand'
import { CameraController, type CamInfo } from './lib/camera'
import { TraceEngine, type Transform } from './lib/engine'
import { DEFAULT_PROCESS, cameraFilterCss, type ProcessParams } from './lib/imageProcessing'
import * as db from './lib/db'
import type { CameraFilters, ProjectRecord, SavedState } from './lib/db'
import { setKeepAwake } from './lib/wakelock'

export const engine = new TraceEngine()
export const camera = new CameraController()

export type Panel = 'transform' | 'adjust' | 'lines' | 'camera' | null
export type Screen = 'stage' | 'projects' | 'settings'
export type Theme = 'system' | 'light' | 'dark'

export const DEFAULT_CAM_FILTERS: CameraFilters = { gray: false, invert: false, brightness: 0, contrast: 0 }

interface AppState {
  ready: boolean
  panel: Panel
  screen: Screen
  immersive: boolean
  theme: Theme
  keepAwake: boolean
  toast: { id: number; text: string } | null

  projectId: string | null
  projectName: string
  hasImage: boolean
  opacity: number
  locked: boolean
  adjust: ProcessParams
  camFilters: CameraFilters
  saving: boolean

  cam: CamInfo
  setPanel(p: Panel): void
  setScreen(s: Screen): void
  setImmersive(v: boolean): void
  setOpacity(v: number): void
  setLocked(v: boolean): void
  setAdjust(p: Partial<ProcessParams>): void
  setLine(p: Partial<ProcessParams['line']>): void
  setCamFilters(p: Partial<CameraFilters>): void
  setTheme(t: Theme): void
  setKeepAwakePref(v: boolean): void
  showToast(text: string): void
}

let toastSeq = 0

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  panel: null,
  screen: 'stage',
  immersive: false,
  theme: 'system',
  keepAwake: true,
  toast: null,

  projectId: null,
  projectName: '',
  hasImage: false,
  opacity: 0.5,
  locked: false,
  adjust: DEFAULT_PROCESS,
  camFilters: DEFAULT_CAM_FILTERS,
  saving: false,

  cam: camera.info,

  setPanel: (panel) => set({ panel }),
  setScreen: (screen) => set({ screen }),
  setImmersive: (immersive) => set({ immersive, ...(immersive ? { panel: null } : {}) }),
  setOpacity: (opacity) => set({ opacity }),
  setLocked: (locked) => set({ locked }),
  setAdjust: (p) => set({ adjust: { ...get().adjust, ...p } }),
  setLine: (p) => {
    const a = get().adjust
    set({ adjust: { ...a, line: { ...a.line, ...p } } })
  },
  setCamFilters: (p) => set({ camFilters: { ...get().camFilters, ...p } }),
  setTheme: (theme) => {
    try {
      if (theme === 'system') localStorage.removeItem('tl-theme')
      else localStorage.setItem('tl-theme', theme)
    } catch {
      /* ignore */
    }
    applyTheme(theme)
    set({ theme })
  },
  setKeepAwakePref: (keepAwake) => {
    void db.kvSet('keepAwake', keepAwake).catch(() => {})
    set({ keepAwake })
  },
  showToast: (text) => {
    const id = ++toastSeq
    set({ toast: { id, text } })
    window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null })
    }, 2600)
  },
}))

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17131D' : '#F7F3F6')
}

// ---- wiring between store, engine and camera (all imperative; no React renders) ----

camera.onChange = (info) => useApp.setState({ cam: info })

engine.onLockedPinch = (k) => camera.zoomBy(k)

export function snapshot(): SavedState {
  const s = useApp.getState()
  return {
    transform: { ...engine.t },
    opacity: s.opacity,
    locked: s.locked,
    adjust: s.adjust,
    camFilters: s.camFilters,
  }
}

let saveTimer = 0

export function scheduleSave() {
  if (!useApp.getState().projectId) return
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => void saveNow(), 600)
}

export async function saveNow() {
  clearTimeout(saveTimer)
  const { projectId, projectName } = useApp.getState()
  if (!projectId) return
  try {
    const rec = await db.getProject(projectId)
    if (!rec) return
    const next: ProjectRecord = {
      ...rec,
      name: projectName || rec.name,
      updatedAt: Date.now(),
      state: snapshot(),
    }
    await db.putProject(next)
  } catch {
    useApp.getState().showToast('儲存失敗，請確認瀏覽器儲存空間')
  }
}

engine.onCommit = scheduleSave

let applying = false

/** Push persisted-state changes in the store to the engine / camera. */
function syncFromStore(s: AppState, prev: AppState | null) {
  if (!prev || s.opacity !== prev.opacity) engine.setOpacity(s.opacity)
  if (!prev || s.locked !== prev.locked) engine.setLocked(s.locked)
  if (!prev || s.adjust !== prev.adjust) engine.setParams(s.adjust)
  if (!prev || s.camFilters !== prev.camFilters) camera.setFilter(cameraFilterCss(s.camFilters))
  if (!prev || s.keepAwake !== prev.keepAwake) void setKeepAwake(s.keepAwake)
  if (
    !applying &&
    prev &&
    (s.opacity !== prev.opacity ||
      s.locked !== prev.locked ||
      s.adjust !== prev.adjust ||
      s.camFilters !== prev.camFilters ||
      s.projectName !== prev.projectName)
  ) {
    scheduleSave()
  }
}

useApp.subscribe((s, prev) => syncFromStore(s, prev))

// ---- project lifecycle ----

async function applyRecord(rec: ProjectRecord, blob: Blob) {
  applying = true
  try {
    await engine.loadBlob(blob, rec.state.transform)
    useApp.setState({
      projectId: rec.id,
      projectName: rec.name,
      hasImage: true,
      opacity: rec.state.opacity,
      locked: rec.state.locked,
      adjust: rec.state.adjust,
      camFilters: rec.state.camFilters,
    })
  } finally {
    applying = false
  }
  void db.kvSet('lastProject', rec.id).catch(() => {})
}

export async function openProject(id: string): Promise<boolean> {
  await saveNow()
  const [rec, blob] = await Promise.all([db.getProject(id), db.getImage(id)])
  if (!rec || !blob) return false
  try {
    await applyRecord(rec, blob)
    return true
  } catch {
    useApp.getState().showToast('無法開啟此專案的圖片')
    return false
  }
}

export async function importFile(file: File): Promise<boolean> {
  if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(file.name)) {
    useApp.getState().showToast('請選擇圖片檔案')
    return false
  }
  await saveNow()
  const id = db.newId()
  const base = file.name.replace(/\.[^.]+$/, '').trim() || '未命名'
  try {
    // Decode first so a broken file never creates an empty project.
    await engine.loadBlob(file)
  } catch {
    useApp.getState().showToast('無法讀取這張圖片，請改用 PNG 或 JPG')
    // restore previous view if there was a project
    const prevId = useApp.getState().projectId
    if (prevId) void openProject(prevId)
    return false
  }
  const state: SavedState = {
    transform: { ...engine.t },
    opacity: useApp.getState().opacity,
    locked: false,
    adjust: DEFAULT_PROCESS,
    camFilters: useApp.getState().camFilters,
  }
  const now = Date.now()
  const rec: ProjectRecord = {
    id,
    name: base,
    createdAt: now,
    updatedAt: now,
    thumb: await engine.thumbnail(),
    state,
  }
  try {
    await db.createProject(rec, file)
  } catch {
    useApp.getState().showToast('儲存失敗，圖片僅暫時顯示')
  }
  applying = true
  useApp.setState({
    projectId: id,
    projectName: base,
    hasImage: true,
    locked: false,
    adjust: DEFAULT_PROCESS,
  })
  applying = false
  void db.kvSet('lastProject', id).catch(() => {})
  return true
}

export async function renameProject(id: string, name: string) {
  const rec = await db.getProject(id)
  if (!rec) return
  const n = name.trim() || rec.name
  await db.putProject({ ...rec, name: n })
  if (useApp.getState().projectId === id) useApp.setState({ projectName: n })
}

export async function duplicateProject(id: string) {
  const [rec, blob] = await Promise.all([db.getProject(id), db.getImage(id)])
  if (!rec || !blob) return
  const now = Date.now()
  await db.createProject({ ...rec, id: db.newId(), name: `${rec.name} 副本`, createdAt: now, updatedAt: now }, blob)
}

export async function removeProject(id: string) {
  await db.deleteProject(id)
  if (useApp.getState().projectId === id) {
    engine.clearImage()
    applying = true
    useApp.setState({ projectId: null, projectName: '', hasImage: false, locked: false, adjust: DEFAULT_PROCESS })
    applying = false
    void db.kvSet('lastProject', null).catch(() => {})
  }
}

export type { Transform }

export async function initApp() {
  let theme: Theme = 'system'
  try {
    const t = localStorage.getItem('tl-theme')
    if (t === 'light' || t === 'dark') theme = t
  } catch {
    /* ignore */
  }
  applyTheme(theme)
  useApp.setState({ theme })
  syncFromStore(useApp.getState(), null)
  try {
    const keep = await db.kvGet<boolean>('keepAwake')
    if (typeof keep === 'boolean') useApp.setState({ keepAwake: keep })
    const last = await db.kvGet<string | null>('lastProject')
    if (last) await openProject(last)
  } catch {
    /* storage unavailable: run without persistence */
  }
  useApp.setState({ ready: true })
}
