/**
 * GLSL for the aura. It is drawn into a small render target (about a third of the screen) every frame,
 * then stretched over the screen with grain and a vignette. The glass slab samples the same texture,
 * so it "refracts" the real background without a second scene pass.
 */
export const fullscreenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const auraFragment = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uAspect;
uniform vec3 uA1;
uniform vec3 uA2;
uniform vec3 uA3;
uniform vec2 uFocus;
uniform float uSpread;
uniform float uDim;
uniform float uVivid;
uniform float uWave;
uniform vec2 uWaveOrigin;
uniform vec2 uPointer;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 p = vec2(uv.x * uAspect, uv.y) + uPointer * 0.04;
  float t = uTime * 0.05;
  vec2 q = vec2(fbm(p * 1.4 + t), fbm(p * 1.4 - t + 3.1));
  vec2 r = vec2(fbm(p * 1.2 + 2.2 * q + vec2(1.7, 9.2) + t * 0.7), fbm(p * 1.2 + 2.2 * q + vec2(8.3, 2.8) - t * 0.5));
  float f = fbm(p * 1.3 + 2.0 * r);

  vec3 col = mix(uA1, uA2, smoothstep(0.4, 0.9, f) * 0.45);
  col = mix(col, uA3, smoothstep(0.6, 0.98, r.x) * 0.35);

  // The light gathers around the screen's focus (top glow on Home, the slab on Now Playing).
  vec2 fd = uv - vec2(uFocus.x, 1.0 - uFocus.y);
  fd.x *= uAspect;
  float glow = exp(-dot(fd, fd) * 2.6 / (uSpread * uSpread));
  col *= mix(0.32, 0.95, glow) * (0.45 + 0.75 * f);

  float grey = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(grey), col, uVivid);

  // Track-change ripple from the slab outwards.
  vec2 wd = uv - vec2(uWaveOrigin.x, 1.0 - uWaveOrigin.y);
  wd.x *= uAspect;
  float ring = exp(-pow((length(wd) - uWave * 1.5) * 7.0, 2.0)) * (1.0 - uWave);
  col += ring * 0.4 * mix(uA1, uA3, 0.5);

  gl_FragColor = vec4(col * (1.0 - uDim), 1.0);
}
`

export const compositeFragment = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uAura;
uniform float uTime;
uniform vec3 uBase;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec3 col = uBase + texture2D(uAura, vUv).rgb;
  vec2 c = vUv - 0.5;
  col *= 1.0 - dot(c, c) * 0.4;
  col += (hash(vUv * 900.0 + fract(uTime)) - 0.5) * 0.025;
  gl_FragColor = vec4(col, 1.0);
}
`
