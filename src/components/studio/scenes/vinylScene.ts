/** Vinyl Turntable (SPEC D1): record at 33⅓ RPM while playing, tonearm swings onto the record, bars ring the platter. */
import * as THREE from 'three'
import { bandAvg, disposeTree, type SceneFactory } from './types'

export const RPM_33 = (33 + 1 / 3) / 60 // revolutions per second
const ARM_REST = 0.42
const ARM_PLAY = 0.05
const BAR_COUNT = 48

export const createVinylScene: SceneFactory = ({ scene, camera, colors }) => {
  const root = new THREE.Group()
  scene.add(root)
  camera.position.set(0, 4.2, 4.6)
  camera.lookAt(0, 0, 0)

  root.add(new THREE.AmbientLight(colors.text, 0.5))
  const key = new THREE.DirectionalLight(colors.text, 1.4)
  key.position.set(2, 5, 3)
  root.add(key)

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 3.8), new THREE.MeshStandardMaterial({ color: colors.muted.clone().multiplyScalar(0.25), roughness: 0.8 }))
  plinth.position.set(0.35, -0.2, 0)
  root.add(plinth)

  const disc = new THREE.Group()
  const record = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.04, 96), new THREE.MeshStandardMaterial({ color: colors.muted.clone().multiplyScalar(0.08), roughness: 0.35, metalness: 0.4 }))
  disc.add(record)
  for (let r = 0.65; r < 1.45; r += 0.09) {
    const groove = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.006, 96), new THREE.MeshBasicMaterial({ color: colors.muted, transparent: true, opacity: 0.18, side: THREE.DoubleSide }))
    groove.rotation.x = -Math.PI / 2
    groove.position.y = 0.021
    disc.add(groove)
  }
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 64), new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.6 }))
  disc.add(label)
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.05), new THREE.MeshBasicMaterial({ color: colors.text }))
  mark.position.x = 0.2 // shows the spin
  disc.add(mark)
  root.add(disc)

  const arm = new THREE.Group()
  arm.position.set(1.9, 0.1, -1.2)
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.25, 32), new THREE.MeshStandardMaterial({ color: colors.muted, metalness: 0.8, roughness: 0.3 }))
  arm.add(pivot)
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.2), new THREE.MeshStandardMaterial({ color: colors.text, metalness: 0.9, roughness: 0.25 }))
  rod.position.set(0, 0.12, 1.1)
  arm.add(rod)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), new THREE.MeshStandardMaterial({ color: colors.accent }))
  head.position.set(0, 0.08, 2.2)
  arm.add(head)
  arm.rotation.y = ARM_REST
  root.add(arm)

  const bars: THREE.Mesh[] = []
  const barGeo = new THREE.BoxGeometry(0.05, 1, 0.05)
  const barMat = new THREE.MeshBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.85 })
  for (let i = 0; i < BAR_COUNT; i++) {
    const a = (i / BAR_COUNT) * Math.PI * 2
    const bar = new THREE.Mesh(barGeo, barMat)
    bar.position.set(Math.cos(a) * 1.68, 0, Math.sin(a) * 1.68)
    bars.push(bar)
    root.add(bar)
  }

  let spin = 0 // current revolutions per second, eases to 33⅓ RPM
  return {
    update(dt, bands, energy, playing) {
      spin += ((playing ? RPM_33 : 0) - spin) * Math.min(1, dt * 2.5)
      disc.rotation.y -= spin * Math.PI * 2 * dt
      arm.rotation.y += ((playing ? ARM_PLAY : ARM_REST) - arm.rotation.y) * Math.min(1, dt * 3)
      for (let i = 0; i < BAR_COUNT; i++) {
        const b = i < BAR_COUNT / 2 ? i : BAR_COUNT - 1 - i // mirrored: lows at the front and the back
        const v = bands[Math.floor((b / (BAR_COUNT / 2)) * bands.length * 0.8)] ?? 0
        const h = 0.04 + v * 0.9
        const bar = bars[i]!
        bar.scale.y = h
        bar.position.y = h / 2
      }
      label.scale.setScalar(1 + bandAvg(bands, 0, 4) * 0.08)
      key.intensity = 1.2 + energy * 0.8
    },
    dispose() {
      disposeTree(root)
    },
  }
}
