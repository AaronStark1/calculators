/**
 * Glass ported from vercel-labs/vgpu (MIT License, Copyright (c) Vercel, Inc.),
 * apps/docs/app/[lang]/(home)/components/prism-background.
 *
 * GLSL ES 3.00 for the four passes of a frame:
 *
 *   1. COMPOSITE  background colour screen-blended with the 2D light canvas,
 *                 written linear into a half-float target.
 *   2. GLASS_BACK back faces — the inner interface. Follows the camera ray
 *                 glass → air, through up to three total internal reflections,
 *                 and lays the studio reflection over the target.
 *   3. COPY       the target to the screen (linear → sRGB).
 *   4. GLASS_FRONT front faces — the outer interface. Reflects the studio and
 *                 refracts the target seen through the solid.
 *
 * World space is CSS pixels (y up, prism centred on the origin). `uUnit` is the
 * number of pixels per vgpu scene unit, so the reference epsilons carry over.
 */

import { STUDIO_GLSL } from './studio'

/** Index of refraction of the glass body (the 2D light uses its own Cauchy fit). */
export const GLASS_IOR = 1.645
export const GLASS_REFLECTION_STRENGTH = 2.14
/** Beer–Lambert absorption per vgpu scene unit, linear RGB. */
export const GLASS_ABSORPTION: readonly [number, number, number] = [1, 1, 0.54]

const HEADER = /* glsl */ `
precision highp float;
precision highp int;
`

const COLOR = /* glsl */ `
vec3 srgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 linearToSrgb(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
/** ±half an 8-bit step of noise, to keep the dark bloom gradients from banding. */
vec3 dither(vec2 pixel) {
  float n = fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  return vec3((n - 0.5) / 255.0);
}
`

const GLASS_UNIFORMS = /* glsl */ `
uniform vec3 uCameraPos;
/** Three sides, front, back as (outward normal, offset). */
uniform vec4 uPlanes[5];
uniform float uUnit;
uniform float uIor;
uniform float uF0;
uniform float uReflectionStrength;
uniform float uExposure;

in vec3 vWorld;
in vec3 vNormal;
out vec4 fragColor;

const float NO_HIT = 1.0e9;

/** Schlick's approximation of the dielectric Fresnel term. */
float dielectricFresnel(float f0, float facing) {
  float oneMinusFacing = 1.0 - clamp(facing, 0.0, 1.0);
  float squared = oneMinusFacing * oneMinusFacing;
  return f0 + (1.0 - f0) * squared * squared * oneMinusFacing;
}

/** Angular size of this pixel along \`direction\`, for filtering the studio. */
float footprint(vec3 direction) {
  return clamp(length(fwidth(direction)), 0.0, 1.5);
}

vec3 sampleEnvironment(vec3 direction, float spread) {
  return studioEnvironment(direction, spread) * uExposure;
}
`

/** Full-screen triangle; `position` is already in clip space. */
export const SCREEN_VERTEX = /* glsl */ `${HEADER}
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

/** The mesh is built in world coordinates, so there is no model matrix. */
export const PRISM_VERTEX = /* glsl */ `${HEADER}
in vec3 position;
in vec3 normal;
uniform mat4 uViewProj;
out vec3 vWorld;
out vec3 vNormal;
void main() {
  vWorld = position;
  vNormal = normal;
  gl_Position = uViewProj * vec4(position, 1.0);
}
`

/** Pass 1 — `1 − (1 − bg)(1 − light)` in display space, stored linear. */
export const COMPOSITE_FRAGMENT = /* glsl */ `${HEADER}
uniform sampler2D uLight;
uniform vec3 uBackground;
in vec2 vUv;
out vec4 fragColor;
${COLOR}
void main() {
  // The canvas is uploaded premultiplied, so rgb already carries rgb·a.
  vec3 light = clamp(texture(uLight, vUv).rgb, 0.0, 1.0);
  vec3 screened = 1.0 - (1.0 - uBackground) * (1.0 - light);
  fragColor = vec4(srgbToLinear(screened), 1.0);
}
`

/** Pass 3 — resolve the linear target to the screen. */
export const COPY_FRAGMENT = /* glsl */ `${HEADER}
uniform sampler2D uScene;
in vec2 vUv;
out vec4 fragColor;
${COLOR}
void main() {
  vec3 color = linearToSrgb(texture(uScene, vUv).rgb);
  fragColor = vec4(color + dither(gl_FragCoord.xy), 1.0);
}
`

/**
 * Pass 2 — inner/back interface (vgpu `glass-back.wgsl`).
 *
 * An environment-only layer: it never reads the scene. Premultiplied Fresnel
 * blending supplies its reflection while the light already in the target stays
 * the transmitted component.
 */
export const GLASS_BACK_FRAGMENT = /* glsl */ `${HEADER}
${COLOR}
${STUDIO_GLSL}
${GLASS_UNIFORMS}
// The rasterised bevel need not lie on any of the five ideal planes.
const int NO_PLANE = 5;
const int MAX_INTERNAL_BOUNCES = 3;

float planeHitDistance(vec3 origin, vec3 direction, vec4 plane, int planeIndex, int departedPlane) {
  if (planeIndex == departedPlane) return NO_HIT;
  float denominator = dot(plane.xyz, direction);
  if (denominator <= 0.00001) return NO_HIT;
  float reach = (plane.w - dot(plane.xyz, origin)) / denominator;
  return reach >= 0.0 ? reach : NO_HIT;
}

/**
 * Nearest ideal plane reached by a ray already inside the glass. The interface
 * just left is excluded by identity: nudging the origin instead can skip a
 * different face near a corner.
 */
void nextSurface(
  vec3 origin, vec3 direction, int departedPlane,
  out float nearest, out vec3 outwardNormal, out int planeIndex
) {
  nearest = planeHitDistance(origin, direction, uPlanes[3], 3, departedPlane);
  outwardNormal = uPlanes[3].xyz;
  planeIndex = 3;
  float backDistance = planeHitDistance(origin, direction, uPlanes[4], 4, departedPlane);
  if (backDistance < nearest) {
    nearest = backDistance;
    outwardNormal = uPlanes[4].xyz;
    planeIndex = 4;
  }
  for (int index = 0; index < 3; index++) {
    float reach = planeHitDistance(origin, direction, uPlanes[index], index, departedPlane);
    if (reach < nearest) {
      nearest = reach;
      outwardNormal = uPlanes[index].xyz;
      planeIndex = index;
    }
  }
}

/**
 * Follow glass → air transmission, continuing through real TIR bounces.
 * On return \`direction\` is the escaped ray (or the last internal one),
 * \`incident\` the ray that met the final interface.
 */
bool traceExit(
  inout vec3 position, inout vec3 direction, inout vec3 inwardNormal,
  inout int planeIndex, out vec3 incident
) {
  for (int bounce = 0; bounce <= MAX_INTERNAL_BOUNCES; bounce++) {
    vec3 transmitted = refract(direction, inwardNormal, uIor);
    if (dot(transmitted, transmitted) > 1.0e-10) {
      incident = direction;
      direction = normalize(transmitted);
      return true;
    }
    direction = reflect(direction, inwardNormal);
    float reach;
    vec3 outwardNormal;
    int hitPlane;
    nextSurface(position, direction, planeIndex, reach, outwardNormal, hitPlane);
    if (reach >= uUnit * 10.0) break;
    position += direction * reach;
    planeIndex = hitPlane;
    // Subsequent interfaces are ideal planes with constant normals.
    inwardNormal = -outwardNormal;
  }
  incident = direction;
  return false;
}

void main() {
  vec3 view = normalize(uCameraPos - vWorld);
  // Back-facing triangles expose their inward normal to the camera ray.
  vec3 position = vWorld;
  vec3 direction = -view;
  vec3 inwardNormal = -normalize(vNormal);
  int planeIndex = NO_PLANE;
  vec3 incident;
  bool escaped = traceExit(position, direction, inwardNormal, planeIndex, incident);

  // The inner-face reflection stays inside the solid: follow it to the next
  // interface (and through any TIR) before sampling the studio with it.
  vec3 reflectedDirection = reflect(incident, inwardNormal);
  vec3 reflectedIncident = reflectedDirection;
  vec3 reflectedNormal = inwardNormal;
  bool reflectedEscaped = false;
  float reach;
  vec3 outwardNormal;
  int hitPlane;
  nextSurface(position, reflectedDirection, planeIndex, reach, outwardNormal, hitPlane);
  if (reach < uUnit * 10.0) {
    vec3 reflectedPosition = position + reflectedDirection * reach;
    reflectedNormal = -outwardNormal;
    reflectedEscaped = traceExit(
      reflectedPosition, reflectedDirection, reflectedNormal, hitPlane, reflectedIncident
    );
  }
  // Taken after tracing, so a pixel that straddles two paths reads as a wide
  // footprint and fades its highlight rather than aliasing.
  float spread = footprint(reflectedDirection);
  float reflectedFacing = clamp(-dot(reflectedIncident, reflectedNormal), 0.0, 1.0);
  float reflectedTransmission =
    reflectedEscaped ? 1.0 - dielectricFresnel(uF0, reflectedFacing) : 0.0;
  vec3 reflectedEnvironment =
    sampleEnvironment(reflectedDirection, spread) * uReflectionStrength * reflectedTransmission;

  float facing = clamp(-dot(incident, inwardNormal), 0.0, 1.0);
  float reflectionWeight = escaped ? dielectricFresnel(uF0, facing) : 1.0;
  fragColor = vec4(reflectedEnvironment * reflectionWeight, reflectionWeight);
}
`

/**
 * Pass 4 — outer/front interface (vgpu `glass.wgsl`).
 *
 * One studio reflection, one refracted scene lookup at the point where the ray
 * meets the first inner face, Beer–Lambert absorption over the distance
 * travelled, and an additive highlight so the bright key keeps its shape. The
 * back pass already owns glass → air and TIR; tracing them again here would
 * bend the same image twice.
 */
export const GLASS_FRONT_FRAGMENT = /* glsl */ `${HEADER}
${COLOR}
${STUDIO_GLSL}
${GLASS_UNIFORMS}
uniform sampler2D uScene;
uniform mat4 uViewProj;
uniform vec2 uResolution;
/** Beer–Lambert absorption per pixel of path, linear RGB. */
uniform vec3 uAbsorption;

/** Distance to one outward plane, or NO_HIT when the ray cannot leave through it. */
float planeExitDistance(vec3 origin, vec3 direction, vec4 plane) {
  float denominator = dot(plane.xyz, direction);
  if (denominator <= 0.00001) return NO_HIT;
  float reach = (plane.w - dot(plane.xyz, origin)) / denominator;
  return reach > uUnit * 0.0001 ? reach : NO_HIT;
}

/** The prism is convex, so a ray inside leaves through the nearest plane. */
float nextSurfaceDistance(vec3 origin, vec3 direction) {
  float nearest = planeExitDistance(origin, direction, uPlanes[3]);
  nearest = min(nearest, planeExitDistance(origin, direction, uPlanes[4]));
  for (int index = 0; index < 3; index++) {
    nearest = min(nearest, planeExitDistance(origin, direction, uPlanes[index]));
  }
  return nearest;
}

vec2 projectToUv(vec3 point) {
  vec4 clip = uViewProj * vec4(point, 1.0);
  return clip.xy / max(clip.w, 0.00001) * 0.5 + 0.5;
}

/** Roll highlights off above 0.8 instead of clipping them. */
vec3 softShoulder(vec3 color) {
  const float start = 0.8;
  float peak = max(color.r, max(color.g, color.b));
  if (peak <= start) return color;
  float range = 1.0 - start;
  float compressed = 1.0 - range * range / (peak + range - start);
  color *= compressed / peak;
  float desaturate = 1.0 - 1.0 / (0.15 * (peak - compressed) + 1.0);
  return mix(color, vec3(compressed), desaturate);
}

void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(uCameraPos - vWorld);
  vec3 incident = -view;
  float facing = clamp(dot(view, normal), 0.0, 1.0);
  vec3 reflectedRay = reflect(incident, normal);
  vec3 reflectedEnvironment = sampleEnvironment(reflectedRay, footprint(reflectedRay));
  float fresnel = dielectricFresnel(uF0, facing);

  vec3 insideDirection = normalize(refract(incident, normal, 1.0 / uIor));
  vec3 shifted = vWorld + insideDirection * (uUnit * 0.0002);
  float travelled = nextSurfaceDistance(shifted, insideDirection);
  bool valid = travelled < uUnit * 10.0;

  vec2 uv = gl_FragCoord.xy / uResolution;
  if (valid) uv = projectToUv(shifted + insideDirection * travelled);
  vec2 halfTexel = 0.5 / uResolution;
  vec3 background = texture(uScene, clamp(uv, halfTexel, vec2(1.0) - halfTexel)).rgb;
  vec3 transmitted = valid ? background * exp(-uAbsorption * travelled) : vec3(0.0);

  vec3 reflected = reflectedEnvironment * uReflectionStrength;
  float grazingWeight = pow(1.0 - facing, 1.5);

  // An energy-conserving mix alone lets a bright panel vanish over a bright
  // transmitted scene, so the isolated panel is added back in linear HDR.
  float luminance = dot(reflectedEnvironment, vec3(0.2126, 0.7152, 0.0722));
  float panelMask = smoothstep(0.5, 0.82, luminance);
  float panelStrength = panelMask
    * clamp(uReflectionStrength * 0.4, 0.0, 0.7)
    * (0.65 + 0.35 * grazingWeight);
  vec3 physicalGlass = transmitted * (1.0 - fresnel) + reflected * fresnel;
  vec3 glass = max(physicalGlass, vec3(0.0)) + max(reflected * panelStrength, vec3(0.0));

  vec3 color = linearToSrgb(softShoulder(glass));
  fragColor = vec4(color + dither(gl_FragCoord.xy), 1.0);
}
`
