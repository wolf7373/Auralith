import { create } from 'zustand'

/**
 * Plain mutable state the stage render loop reads every frame. GSAP (src/motion/director.ts) tweens these numbers;
 * React never re-renders for them.
 */
export type Mood = 'home' | 'search' | 'library' | 'nowplaying' | 'other'

export interface MoodParams {
  /** Where the aura glows most (0..1 of the screen, y from the top). */
  focusX: number
  focusY: number
  /** Size of that glow. */
  spread: number
  /** 0 = full light, 1 = black. */
  dim: number
  /** How much the light specks orbit the focus. */
  swirl: number
}

export const MOODS: Record<Mood, MoodParams> = {
  home: { focusX: 0.5, focusY: 0.12, spread: 1.05, dim: 0.08, swirl: 0.1 },
  search: { focusX: 0.5, focusY: 0.2, spread: 0.6, dim: 0.42, swirl: 0.05 },
  library: { focusX: 0.72, focusY: 0.3, spread: 0.85, dim: 0.3, swirl: 0.85 },
  nowplaying: { focusX: 0.5, focusY: 0.34, spread: 1.15, dim: 0, swirl: 0.45 },
  other: { focusX: 0.5, focusY: 0.1, spread: 0.9, dim: 0.35, swirl: 0.1 },
}

export interface Rgb01 {
  r: number
  g: number
  b: number
}

export const stage = {
  aura: [
    { r: 1, g: 0.69, b: 0.13 },
    { r: 0.07, g: 0.76, b: 0.69 },
    { r: 1, g: 0.24, b: 0.55 },
  ] as [Rgb01, Rgb01, Rgb01],
  mood: { ...MOODS.home },
  /** Flow speed: 1 while playing, slower on pause. */
  breath: 1,
  /** Colour strength: 1 while playing, a little faded on pause. */
  vivid: 1,
  /** Track-change ripple, 0..1. */
  wave: 0,
  /** Search typing pulls the specks toward the search box, 0..1. */
  pull: 0,
  /** Pointer / phone-tilt parallax target, -1..1. */
  pointer: { x: 0, y: 0 },
  monolith: {
    /** Element whose screen rect the glass slab fills (Now Playing art slot). */
    slot: null as HTMLElement | null,
    /** 0 hidden .. 1 shown (video mode turns it edge-on and hides it). */
    show: 0,
    /** Accumulated flip angle (radians); each track change adds PI. */
    flip: 0,
    flipTarget: 0,
    /** Horizontal swipe on the slot, -1..1, turns the slab. */
    drag: 0,
    cover: '',
    title: '',
    artist: '',
  },
  playing: false,
  lastPoke: 0,
  /** Set by the renderer: restarts the loop after it went to sleep. */
  wake: null as null | (() => void),
}

/** Something will animate: keep the loop awake for the next 10 s (it sleeps on pause otherwise). */
export function pokeStage() {
  stage.lastPoke = typeof performance !== 'undefined' ? performance.now() : 0
  stage.wake?.()
}

interface StageFlags {
  /** The WebGL stage is drawing. When false the UI shows its flat (DOM) fallbacks. */
  live: boolean
  /** The mobile Now Playing sheet is open: the app behind it fades and the stage shows through. */
  npOpen: boolean
  setLive: (live: boolean) => void
  setNpOpen: (npOpen: boolean) => void
}

export const useStageFlags = create<StageFlags>((set) => ({
  live: false,
  npOpen: false,
  setLive: (live) => set({ live }),
  setNpOpen: (npOpen) => set({ npOpen }),
}))
