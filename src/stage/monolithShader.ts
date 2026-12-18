/**
 * Glass slab shaders. No MeshPhysicalMaterial transmission (it renders the scene a second time, too heavy for phones):
 * the glass samples the aura render target at its own screen position, bent by the surface normal,
 * plus a fresnel rim in the aura colours and a moving specular streak.
 */
export const glassVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
varying vec4 vClip;
varying vec3 vLocal;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  vLocal = position;
  vClip = projectionMatrix * viewMatrix * world;
  gl_Position = vClip;
}
`

export const glassFragment = /* glsl */ `
precision highp float;
uniform sampler2D uAura;
uniform vec3 uA1;
uniform vec3 uA3;
uniform float uShow;
uniform float uSpin;
varying vec3 vNormal;
varying vec3 vView;
varying vec4 vClip;
varying vec3 vLocal;

void main() {
  vec3 n = normalize(vNormal);
  float facing = clamp(dot(n, normalize(vView)), 0.0, 1.0);
  float fres = pow(1.0 - facing, 2.6);
  vec2 screen = vClip.xy / vClip.w * 0.5 + 0.5;
  vec3 bent = texture2D(uAura, clamp(screen + n.xy * 0.06, 0.0, 1.0)).rgb;
  vec3 rim = mix(uA1, uA3, smoothstep(-0.6, 0.6, vLocal.y)) * fres * 1.4;
  float streak = smoothstep(0.08, 0.0, abs(vLocal.x * 0.8 + vLocal.y * 0.55 - sin(uSpin) * 0.9));
  vec3 col = bent * 1.6 + rim + vec3(streak * 0.22);
  float alpha = (0.1 + fres * 0.75 + streak * 0.18) * uShow;
  gl_FragColor = vec4(col, alpha);
}
`

export const coverVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/** The cover inside the slab: rounded corners, a soft inner shadow, mirrored when seen from the back (after a flip). */
export const coverFragment = /* glsl */ `
precision highp float;
uniform sampler2D uCover;
uniform vec4 uCrop;
uniform float uShow;
uniform float uRadius;
varying vec2 vUv;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 uv = vUv;
  if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
  float d = roundedBox(vUv - 0.5, vec2(0.5), uRadius);
  float mask = smoothstep(0.004, -0.004, d);
  vec3 col = texture2D(uCover, uCrop.xy + uv * uCrop.zw).rgb;
  col *= 0.78 + 0.22 * smoothstep(0.0, -0.12, d);
  gl_FragColor = vec4(col, mask * uShow);
}
`
