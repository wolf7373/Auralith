/** Particle Wave Grid (SPEC D1): a square field of points; columns follow the bands, waves roll across it. */
import * as THREE from 'three'
import { disposeTree, type SceneFactory } from './types'

const SIZE = 9 // world units across

export const createParticleWaveScene: SceneFactory = ({ scene, camera, quality, colors }) => {
  const side = Math.round(Math.sqrt(quality.particles))
  const count = side * side
  const positions = new Float32Array(count * 3)
  const colorArr = new Float32Array(count * 3)
  const tint = new THREE.Color()
  for (let z = 0; z < side; z++) {
    for (let x = 0; x < side; x++) {
      const i = (z * side + x) * 3
      positions[i] = (x / (side - 1) - 0.5) * SIZE
      positions[i + 2] = (z / (side - 1) - 0.5) * SIZE
      tint.copy(colors.primary).lerp(colors.accent, x / (side - 1))
      colorArr.set([tint.r, tint.g, tint.b], i)
    }
  }
  const geo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(positions, 3)
  posAttr.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', posAttr)
  geo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3))
  const mat = new THREE.PointsMaterial({ size: 0.06 * Math.sqrt(4900 / count), vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true })
  const points = new THREE.Points(geo, mat)
  points.name = 'particle-grid'
  scene.add(points)

  camera.position.set(0, 3.4, 6.2)
  camera.lookAt(0, 0, 0)

  let t = 0
  return {
    update(dt, bands, energy, playing) {
      t += dt * (playing ? 1 : 0.25)
      const n = bands.length
      for (let z = 0; z < side; z++) {
        const zf = z / (side - 1)
        for (let x = 0; x < side; x++) {
          const xf = x / (side - 1)
          const band = bands[Math.min(n - 1, Math.floor(Math.abs(xf - 0.5) * 2 * n * 0.85))] ?? 0 // lows in the middle
          const wave = Math.sin(xf * 9 + t * 1.6) * Math.cos(zf * 7 - t * 1.1) * (0.15 + energy * 0.35)
          positions[(z * side + x) * 3 + 1] = wave + band * 1.4 * (1 - Math.abs(zf - 0.5))
        }
      }
      posAttr.needsUpdate = true
      points.rotation.y += dt * 0.05
      mat.opacity = 0.6 + energy * 0.4
    },
    dispose() {
      disposeTree(points)
    },
  }
}
