import { useEffect } from 'react'
import { camera, engine, importFile, initApp, saveNow, useApp } from './store'
import { Stage } from './components/Stage'
import { BottomStack, Center, ImmersiveControls, Rail, Toast, TopBar } from './components/Chrome'
import { ProjectsScreen, SettingsScreen } from './components/Screens'
import { useBackLayer } from './components/ui'

export default function App() {
  const panel = useApp((s) => s.panel)
  const screen = useApp((s) => s.screen)
  const immersive = useApp((s) => s.immersive)

  useBackLayer(panel !== null, () => useApp.getState().setPanel(null))
  useBackLayer(screen !== 'stage', () => useApp.getState().setScreen('stage'))
  useBackLayer(immersive, () => useApp.getState().setImmersive(false))

  // Boot: restore project, start camera if permission was already granted.
  useEffect(() => {
    void initApp()
    void (async () => {
      const perm = await camera.permissionState()
      if (perm === 'granted') await camera.start()
      else if (!window.isSecureContext) await camera.start()
    })()
  }, [])

  // Background / foreground handling.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') void saveNow()
      else {
        void camera.resume()
        engine.resize()
        engine.invalidate()
      }
    }
    const onHide = () => void saveNow()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('orientationchange', () => setTimeout(() => engine.resize(), 250))
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', onHide)
    }
  }, [])

  // Real fullscreen where the platform allows it; chrome-less mode everywhere.
  useEffect(() => {
    const root = document.documentElement
    if (immersive) {
      if (!document.fullscreenElement && root.requestFullscreen) root.requestFullscreen().catch(() => {})
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
  }, [immersive])
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement && useApp.getState().immersive) useApp.getState().setImmersive(false)
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  // Desktop conveniences: drop and paste images.
  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault()
    const drop = (e: DragEvent) => {
      e.preventDefault()
      const f = e.dataTransfer?.files?.[0]
      if (f) void importFile(f)
    }
    const paste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      if (f) void importFile(f)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
      window.removeEventListener('paste', paste)
    }
  }, [])

  // Block browser zoom shortcuts / double-tap zoom outside the sheets.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault()
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <div className={`app ${immersive ? 'immersive' : ''}`}>
      <Stage />
      <div className="chrome" inert={screen !== 'stage'}>
        {!immersive && (
          <>
            <TopBar />
            <Rail />
            <Center />
            <BottomStack />
          </>
        )}
        {immersive && <ImmersiveControls />}
      </div>
      {screen === 'projects' && <ProjectsScreen />}
      {screen === 'settings' && <SettingsScreen />}
      <Toast />
    </div>
  )
}
