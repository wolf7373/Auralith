import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, Vector3 } from 'three'

/**
 * Light specks in three depth layers. Positions are computed in the vertex shader (no per-frame JS loop):
 * slow upward drift, orbit around the mood focus ("swirl"), pull toward the search box while typing,
 * parallax by depth from the pointer / phone tilt.
 */
const vertex = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform float uAspect;
uniform float uSwirl;
uniform float uPull;
uniform vec2 uFocus;
uniform vec2 uPointer;
uniform float uPixel;
uniform float uBreath;
varying float vLayer;
varying float vTw;
varying float vHue;

void main() {
  float layer = aSeed.z;
  vLayer = layer;
  vHue = fract(aSeed.x * 7.13 + aSeed.y * 3.7);
  float speed = 0.006 + layer * 0.01;
  vec2 p = vec2(aSeed.x * 2.0 - 1.0, fract(aSeed.y + uTime * speed * uBreath) * 2.0 - 1.0);
  p.x *= uAspect;

  vec2 focus = vec2((uFocus.x * 2.0 - 1.0) * uAspect, 1.0 - uFocus.y * 2.0);
  vec2 d = p - focus;
  float ang = uSwirl * uTime * (0.05 + 0.06 * layer) / (0.35 + length(d));
  float s = sin(ang);
  float c = cos(ang);
  p = focus + mat2(c, -s, s, c) * d;
  p = mix(p, focus, uPull * (0.15 + 0.2 * layer) * smoothstep(1.6, 0.2, length(d)));
  p += uPointer * (0.015 + layer * 0.035);
  p.x /= uAspect;

  vTw = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed.x * 1.7) + aSeed.y * 40.0);
  gl_Position = vec4(p, 0.0, 1.0);
  gl_PointSize = (1.2 + layer * 1.6) * uPixel * (0.8 + 0.4 * fract(aSeed.x * 91.7));
}
`

const fragment = /* glsl */ `
precision mediump float;
uniform vec3 uA1;
uniform vec3 uA2;
uniform vec3 uA3;
uniform float uDim;
varying float vLayer;
varying float vTw;
varying float vHue;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 col = vHue < 0.33 ? uA1 : vHue < 0.66 ? uA2 : uA3;
  col = mix(vec3(1.0), col, 0.55);
  gl_FragColor = vec4(col * a * vTw * (0.25 + vLayer * 0.22) * (1.0 - uDim * 0.7), 1.0);
}
`

export function createSpecks(count: number) {
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = Math.random()
    seeds[i * 3 + 1] = Math.random()
    seeds[i * 3 + 2] = Math.floor(Math.random() * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 3))
  // Dummy positions: the vertex shader places every point itself.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))

  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uSwirl: { value: 0 },
      uPull: { value: 0 },
      uFocus: { value: new Vector2(0.5, 0.2) },
      uPointer: { value: new Vector2() },
      uPixel: { value: 1 },
      uBreath: { value: 1 },
      uDim: { value: 0 },
      uA1: { value: new Vector3() },
      uA2: { value: new Vector3() },
      uA3: { value: new Vector3() },
    },
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 1
  return { points, material, dispose: () => (geometry.dispose(), material.dispose()) }
}
