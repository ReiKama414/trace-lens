import { useEffect, useRef } from 'react'
import { camera, engine } from '../store'

/**
 * Camera <video> + overlay <canvas>. React renders this once; afterwards the
 * engine and camera controller mutate the DOM directly.
 */
export function Stage() {
  const ref = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = ref.current!
    el.prepend(camera.video)
    engine.attach(el, canvasRef.current!)
    return () => {
      engine.detach()
      camera.video.remove()
    }
  }, [])

  return (
    <div ref={ref} className="stage" data-testid="stage">
      <canvas ref={canvasRef} className="overlay" data-testid="overlay" />
    </div>
  )
}
