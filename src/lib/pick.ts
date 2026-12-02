import { importFile, useApp } from '../store'

let input: HTMLInputElement | null = null

/** Opens the system image picker. Must be called synchronously from a user gesture. */
export function pickImage() {
  input?.remove()
  const el = document.createElement('input')
  el.type = 'file'
  el.accept = 'image/*'
  el.hidden = true
  el.dataset.testid = 'file-input'
  el.addEventListener('change', async () => {
    const f = el.files?.[0]
    el.remove()
    if (input === el) input = null
    if (!f) return
    if (await importFile(f)) useApp.setState({ screen: 'stage', panel: null })
  })
  document.body.appendChild(el)
  input = el
  el.click()
}
