/** Cyber Tunnel (SPEC D1): neon polygon rings rush past the camera; speed follows energy, each ring pulses on a band. */
import * as THREE from 'three'
import { bandAvg, disposeTree, type SceneFactory } from './types'

const DEPTH = 40
const SIDES = 8

export const createCyberTunnelScene: SceneFactory = ({ scene, camera, quality, colors }) => {
  const root = new THREE.Group()
  scene.add(root)
  scene.fog = new THREE.Fog(colors.muted.clone().multiplyScalar(0.05), 4, DEPTH)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, 0, -1)

  const shape: THREE.Vector3[] = []
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2 + Math.PI / SIDES
    shape.push(new THREE.Vector3(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0))
  }
  const ringGeo = new THREE.BufferGeometry().setFromPoints(shape)
  const rings: THREE.LineLoop[] = []
  for (let i = 0; i < quality.rings; i++) {
    const mat = new THREE.LineBasicMaterial({ color: (i % 2 ? colors.primary : colors.accent).clone(), transparent: true })
    const ring = new THREE.LineLoop(ringGeo, mat)
    ring.position.z = -(i / quality.rings) * DEPTH
    rings.push(ring)
    root.add(ring)
  }

  // four long rails give a sense of speed
  const railGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -DEPTH)])
  const railMat = new THREE.LineBasicMaterial({ color: colors.muted, transparent: true, opacity: 0.35 })
  for (let i = 0; i < 4; i++) {
    const rail = new THREE.Line(railGeo, railMat)
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    rail.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0)
    root.add(rail)
  }

  let twist = 0
  return {
    update(dt, bands, energy, playing) {
      const speed = (playing ? 4 : 0.6) + energy * 14
      twist += dt * (0.1 + bandAvg(bands, 0, 6) * 0.6)
      const n = bands.length
      rings.forEach((ring, i) => {
        ring.position.z += speed * dt
        if (ring.position.z > 0.5) ring.position.z -= DEPTH
        const band = bands[Math.floor((i / rings.length) * n * 0.8)] ?? 0
        ring.scale.setScalar(1 + band * 0.35)
        ring.rotation.z = twist + i * 0.04
        ;(ring.material as THREE.LineBasicMaterial).opacity = 0.35 + band * 0.65
      })
      camera.rotation.z = Math.sin(twist * 0.7) * 0.08
    },
    dispose() {
      scene.fog = null
      disposeTree(root)
    },
  }
}
