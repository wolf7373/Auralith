import { stage, pokeStage, type Mood } from '../stage/stageState'
import type { Aura } from '../utils/auraPalette'

/**
 * Lazy front for the motion director. GSAP (in `director.ts`) is fetched on the first call instead of riding in the
 * main bundle. What the rest of the UI needs straight away happens here at once (aura CSS variables, the playing
 * flag the stage loop reads); the tweens follow when the director has loaded, in the order they were asked for.
 */
type Director = typeof import('./director')

let mod: Director | null = null
let loading: Promise<Director> | null = null

function run(fn: (d: Director) => void) {
  if (mod) return fn(mod)
  loading ??= import('./director').then((d) => (mod = d))
  void loading.then(fn)
}

export function setAura(aura: Aura) {
  const root = typeof document !== 'undefined' ? document.documentElement : null
  aura.forEach((hex, i) => root?.style.setProperty(`--aura-${i + 1}`, hex))
  run((d) => d.setAura(aura))
}

export function setPlaying(playing: boolean) {
  stage.playing = playing
  pokeStage()
  run((d) => d.setPlaying(playing))
}

export const setMood = (mood: Mood) => run((d) => d.setMood(mood))
export const flipMonolith = (direction?: 1 | -1) => run((d) => d.flipMonolith(direction))
export const primeFlip = (direction: 1 | -1) => run((d) => d.primeFlip(direction))
export const setMonolith = (show: number) => run((d) => d.setMonolith(show))
export const dragMonolith = (amount: number, release = false) => run((d) => d.dragMonolith(amount, release))
export const pulse = (pullTo = 1) => run((d) => d.pulse(pullTo))

/** Starts fetching GSAP early (e.g. when the 3D stage starts), so the first tween does not wait for the network. */
export const preloadMotion = () => run(() => {})
