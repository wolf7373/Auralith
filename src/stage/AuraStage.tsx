import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useUIStore } from '../stores/uiStore'
import { useStageSync } from '../motion/useStageSync'
import { useStageFlags } from './stageState'

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
  cancelIdleCallback?: (id: number) => void
}

/**
 * The one canvas behind the whole app. First paint is the CSS gradient (`.aura-fallback`); three.js loads after the
 * page is idle and the canvas fades in over it. Weak devices, reduced motion and failed WebGL keep the gradient only.
 */
export function AuraStage() {
  useStageSync()
  const hostRef = useRef<HTMLDivElement>(null)
  const tier = useUIStore((s) => s.performanceTier)
  const live = useStageFlags((s) => s.live)
  const setLive = useStageFlags((s) => s.setLive)
  // Follows the OS setting live, so switching reduced motion on stops the stage without a reload.
  const reduce = !!useReducedMotion()

  useEffect(() => {
    const host = hostRef.current
    if (!host || tier === 'low' || reduce || !('WebGLRenderingContext' in window)) return
    const w = window as IdleWindow
    let stop: (() => void) | null = null
    let cancelled = false
    const boot = () => {
      import('./stageRenderer')
        .then(({ startStage }) => {
          if (cancelled) return
          const onLost = () => {
            stop?.()
            stop = null
            setLive(false)
          }
          stop = startStage(host, { tier, onLost })
          setLive(true)
        })
        .catch(() => setLive(false))
    }
    const idleId = w.requestIdleCallback ? w.requestIdleCallback(boot, { timeout: 2500 }) : window.setTimeout(boot, 600)
    return () => {
      cancelled = true
      if (w.cancelIdleCallback) w.cancelIdleCallback(idleId)
      else window.clearTimeout(idleId)
      stop?.()
      setLive(false)
    }
  }, [tier, reduce, setLive])

  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
      <div className="aura-fallback absolute inset-0" />
      <div ref={hostRef} className="absolute inset-0 transition-opacity duration-1000 ease-out" style={{ opacity: live ? 1 : 0 }} />
    </div>
  )
}
