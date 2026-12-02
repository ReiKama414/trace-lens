import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles/app.css'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(<App />)

if (location.search.includes('qa')) {
  void import('./store').then((m) => {
    ;(window as unknown as Record<string, unknown>).__tl = { engine: m.engine, camera: m.camera, useApp: m.useApp }
  })
}
