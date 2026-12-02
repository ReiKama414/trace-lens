let sentinel: WakeLockSentinel | null = null
let wanted = false

export const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator

async function acquire() {
  if (!wakeLockSupported || sentinel || document.visibilityState !== 'visible') return
  try {
    sentinel = await navigator.wakeLock.request('screen')
    sentinel.addEventListener('release', () => {
      sentinel = null
    })
  } catch {
    sentinel = null
  }
}

export async function setKeepAwake(on: boolean) {
  wanted = on
  if (on) await acquire()
  else {
    try {
      await sentinel?.release()
    } catch {
      /* ignore */
    }
    sentinel = null
  }
}

document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible') void acquire()
})
