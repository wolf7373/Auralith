import { gsap } from 'gsap'
import { MOODS, pokeStage, stage, type Mood } from '../stage/stageState'
import { hexToRgb01, type Aura } from '../utils/auraPalette'

/**
 * Motion director: the one place that animates the stage numbers (GSAP). Framer Motion keeps gestures and layout;
 * an element is never animated by both. Every tween pokes the stage so its render loop stays awake while it runs.
 */
const reduced = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const dur = (s: number) => (reduced() ? 0 : s)

let auraTl: gsap.core.Timeline | null = null
let flipTween: gsap.core.Tween | null = null

/** New cover colours: the aura fades to them and a ripple runs out from the focus. A newer call cancels this one. */
export function setAura(aura: Aura) {
  auraTl?.kill()
  pokeStage()
  const root = typeof document !== 'undefined' ? document.documentElement : null
  aura.forEach((hex, i) => root?.style.setProperty(`--aura-${i + 1}`, hex))
  const tl = gsap.timeline({ onUpdate: pokeStage })
  aura.forEach((hex, i) => tl.to(stage.aura[i]!, { ...hexToRgb01(hex), duration: dur(0.9), ease: 'sine.inOut' }, 0))
  if (!reduced()) tl.fromTo(stage, { wave: 0 }, { wave: 1, duration: 1.4, ease: 'power2.out', immediateRender: false }, 0).set(stage, { wave: 0 })
  auraTl = tl
  return tl
}

let primed: 1 | -1 = 1

/** A swipe sets the way the next flip turns (it keeps going the way the finger went). */
export function primeFlip(direction: 1 | -1) {
  primed = direction
}

/** Track change: the glass slab turns half a turn; the cover is swapped while it is edge-on. Rapid Next keeps adding turns. */
export function flipMonolith(direction: 1 | -1 = primed) {
  primed = 1
  flipTween?.kill()
  pokeStage()
  stage.monolith.flipTarget += Math.PI * direction
  flipTween = gsap.to(stage.monolith, { flip: stage.monolith.flipTarget, duration: dur(0.95), ease: 'power3.inOut', onUpdate: pokeStage })
  return flipTween
}

export function setMood(mood: Mood) {
  pokeStage()
  return gsap.to(stage.mood, { ...MOODS[mood], duration: dur(1.2), ease: 'power2.inOut', overwrite: true, onUpdate: pokeStage })
}

/** Playing: the aura flows at full speed and colour. Paused: it slows down and fades a little, then the loop sleeps. */
export function setPlaying(playing: boolean) {
  stage.playing = playing
  pokeStage()
  return gsap.to(stage, { breath: playing ? 1 : 0.25, vivid: playing ? 1 : 0.78, duration: dur(1.6), ease: 'sine.inOut', overwrite: 'auto', onUpdate: pokeStage })
}

/** Shows (1) or hides (0) the glass slab. Hiding turns it edge-on as it fades (video mode). */
export function setMonolith(show: number) {
  pokeStage()
  return gsap.to(stage.monolith, { show, duration: dur(show ? 0.9 : 0.5), ease: show ? 'power3.out' : 'power2.in', overwrite: 'auto', onUpdate: pokeStage })
}

/** Swipe on the slab: follows the finger directly; on release it springs back (or the flip takes over). */
export function dragMonolith(amount: number, release = false) {
  pokeStage()
  if (!release) {
    gsap.killTweensOf(stage.monolith, 'drag')
    stage.monolith.drag = Math.max(-1, Math.min(1, amount))
    return null
  }
  return gsap.to(stage.monolith, { drag: 0, duration: dur(0.6), ease: 'elastic.out(1, 0.55)', onUpdate: pokeStage })
}

/** Search typing pulls the specks toward the box, then lets them drift back. */
export function pulse(pullTo = 1) {
  pokeStage()
  gsap.killTweensOf(stage, 'pull')
  return gsap.timeline({ onUpdate: pokeStage })
    .to(stage, { pull: pullTo, duration: dur(0.25), ease: 'power2.out' })
    .to(stage, { pull: 0, duration: dur(1.4), ease: 'sine.out' })
}
