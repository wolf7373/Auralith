import { DoubleSide, FrontSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Texture, Vector3, Vector4 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { coverFragment, coverVertex, glassFragment, glassVertex } from './monolithShader'
import { loadCover } from './coverTexture'
import { stage } from './stageState'

const SLAB_DEPTH = 0.14

/**
 * The glass monolith: a rounded slab with the cover floating inside. It fills the Now Playing slot element's
 * screen rect, sways with the pointer, turns with a swipe, flips on a track change (the new cover is swapped in
 * while the slab is edge-on) and turns edge-on to hide in video mode.
 */
export function createMonolith(auraTexture: Texture) {
  const group = new Group()
  const glassMat = new ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    uniforms: { uAura: { value: auraTexture }, uA1: { value: new Vector3() }, uA3: { value: new Vector3() }, uShow: { value: 0 }, uSpin: { value: 0 } },
  })
  const coverMat = new ShaderMaterial({
    vertexShader: coverVertex,
    fragmentShader: coverFragment,
    transparent: true,
    side: DoubleSide,
    uniforms: { uCover: { value: null as Texture | null }, uCrop: { value: new Vector4(0, 0, 1, 1) }, uShow: { value: 0 }, uRadius: { value: 0.06 } },
  })
  const glass = new Mesh(new RoundedBoxGeometry(1, 1.22, SLAB_DEPTH, 4, 0.07), glassMat)
  const cover = new Mesh(new PlaneGeometry(0.86, 0.86), coverMat)
  cover.position.set(0, 0.11, 0)
  glass.renderOrder = 3
  cover.renderOrder = 2
  group.add(cover, glass)
  group.visible = false

  let shownCover = ''
  let pendingCover = ''
  let loadingFor = ''
  let lastSide = 1
  let current: Texture | null = null
  let disposed = false

  const swapIn = (key: string) => {
    if (loadingFor === key) return
    loadingFor = key
    const { cover: url, title, artist } = stage.monolith
    void loadCover(url, title, artist).then(({ texture, crop }) => {
      if (disposed || loadingFor !== key) return texture.dispose()
      current?.dispose()
      current = texture
      coverMat.uniforms.uCover!.value = texture
      ;(coverMat.uniforms.uCrop!.value as Vector4).copy(crop)
      shownCover = key
    })
  }

  /** Called every frame with the world size of one CSS pixel at the slab's depth. */
  const update = (time: number, worldPerPx: number, viewW: number, viewH: number) => {
    const m = stage.monolith
    const rect = m.slot?.isConnected ? m.slot.getBoundingClientRect() : null
    const show = rect && rect.width > 0 ? m.show : 0
    group.visible = show > 0.01
    if (!group.visible || !rect) return null

    const key = `${m.cover}|${m.title}`
    const flipping = Math.abs(m.flip - m.flipTarget) > 0.01
    // No flip running (first cover, or the same song switched between video and audio): swap straight away.
    if (!shownCover || (key !== shownCover && !flipping)) swapIn(key)
    else if (key !== shownCover) pendingCover = key
    // Swap the cover while the slab is edge-on, so the flip reveals the new one.
    const side = Math.cos(m.flip) >= 0 ? 1 : -1
    if (side !== lastSide && pendingCover) {
      swapIn(pendingCover)
      pendingCover = ''
    }
    lastSide = side

    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    group.position.set((cx - viewW / 2) * worldPerPx, -(cy - viewH / 2) * worldPerPx, 0)
    const scale = Math.min(rect.width, rect.height / 1.22) * worldPerPx
    group.scale.setScalar(scale * (0.9 + 0.1 * show))
    const sway = Math.sin(time * 0.45) * 0.1
    group.rotation.y = m.flip + sway + stage.pointer.x * 0.22 + m.drag * 0.9 + (1 - show) * 1.4
    group.rotation.x = -stage.pointer.y * 0.14 + Math.sin(time * 0.31) * 0.04
    glassMat.uniforms.uShow!.value = show
    glassMat.uniforms.uSpin!.value = group.rotation.y * 1.6 + time * 0.12
    coverMat.uniforms.uShow!.value = shownCover ? show : 0
    const [a1, , a3] = stage.aura
    ;(glassMat.uniforms.uA1!.value as Vector3).set(a1.r, a1.g, a1.b)
    ;(glassMat.uniforms.uA3!.value as Vector3).set(a3.r, a3.g, a3.b)
    return { x: cx / viewW, y: cy / viewH }
  }

  const dispose = () => {
    disposed = true
    current?.dispose()
    glass.geometry.dispose()
    cover.geometry.dispose()
    glassMat.dispose()
    coverMat.dispose()
  }
  return { group, update, dispose }
}
