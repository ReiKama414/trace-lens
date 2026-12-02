/**
 * Maps Android back / browser back to closing the top-most UI layer.
 *
 * `stack` is the set of open layers; `depth` is how many history entries we have
 * pushed. Both are reconciled in a microtask so that closing one layer and opening
 * another in the same React commit reuses the existing history entry.
 */
interface Layer {
  id: number
  close: () => void
}

const stack: Layer[] = []
let seq = 0
let depth = 0
let busy = false
let scheduled = false

function reconcile() {
  scheduled = false
  if (busy) return
  const want = stack.length
  while (depth < want) {
    history.pushState({ tl: ++seq }, '')
    depth++
  }
  if (depth > want) {
    const n = depth - want
    depth = want
    busy = true
    history.go(-n)
  }
}

function schedule() {
  if (scheduled) return
  scheduled = true
  queueMicrotask(reconcile)
}

window.addEventListener('popstate', () => {
  if (busy) {
    // our own programmatic traversal finished
    busy = false
    reconcile()
    return
  }
  if (depth > 0) depth--
  const top = stack.pop()
  top?.close()
  schedule()
})

export function pushLayer(close: () => void): number {
  const id = ++seq
  stack.push({ id, close })
  schedule()
  return id
}

export function removeLayer(id: number) {
  const idx = stack.findIndex((l) => l.id === id)
  if (idx === -1) return
  stack.splice(idx, 1)
  schedule()
}
