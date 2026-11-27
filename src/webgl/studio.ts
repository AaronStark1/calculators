/**
 * The deliberately sparse studio the prism reflects, as an analytic GLSL
 * function (port of vgpu `environment.wgsl`; credit in `glassShaders.ts`).
 *
 * A near-black room with a darker back wall (−z) and a lighter floor, lit by
 * three panels: a broad back-left wall, a soft warm fill below the prism and a
 * cool, crisp key on the right that does most of the work.
 *
 * vgpu bakes this into a mip-mapped texture and picks a level from the ray
 * footprint; here the footprint feathers the panels analytically instead.
 *
 * Requires `srgbToLinear(vec3)` to be declared earlier in the shader.
 */

/** Multiplier applied to every studio sample. */
export const STUDIO_EXPOSURE = 2.3

export const STUDIO_GLSL = /* glsl */ `
float studioPanelMask(vec3 direction, vec3 panelDirection, vec2 size, float feather, float spread) {
  vec3 forward = normalize(panelDirection);
  // Any helper axis works as long as it is not parallel to the panel's own.
  vec3 helper = abs(forward.y) > 0.92 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(helper, forward));
  vec3 up = cross(forward, right);
  float facing = dot(direction, forward);
  if (facing <= 0.01) return 0.0;
  float localX = abs(dot(direction, right) / facing);
  float localY = abs(dot(direction, up) / facing);
  // A pixel that covers more of the studio than the panel itself sees the
  // panel's average, not a point sample: widen the edge by the footprint and
  // dim by the area ratio. This is what keeps the fillets from sparkling.
  float edgeX = 1.0 - smoothstep(size.x - spread, size.x + feather + spread, localX);
  float edgeY = 1.0 - smoothstep(size.y - spread, size.y + feather + spread, localY);
  float coverage = (size.x * size.y) / ((size.x + spread) * (size.y + spread));
  return edgeX * edgeY * coverage;
}

/**
 * Radiance arriving from \`directionInput\`, in linear RGB (before exposure).
 * \`spread\` is the angular footprint of the pixel, in tangent units.
 */
vec3 studioEnvironment(vec3 directionInput, float spread) {
  vec3 direction = normalize(directionInput);
  float floorBlend = 1.0 - smoothstep(-0.22, -0.02, direction.y);
  vec3 room = mix(vec3(0.00025, 0.0003, 0.0004), vec3(0.006, 0.007, 0.009), floorBlend);

  // The wall behind the prism is driven essentially to black so the glass
  // reflects the same dark surface it stands in front of.
  float negativeZ = 1.0 - smoothstep(-0.08, 0.08, direction.z);
  float aboveFloor = smoothstep(-0.28, -0.08, direction.y);
  room = mix(room, vec3(0.00002), negativeZ * aboveFloor);

  // A restrained seam, just bright enough to keep the floor/wall read.
  float horizon = exp(-abs(direction.y + 0.1) * 22.0) * 0.0012;
  vec3 color = room + vec3(horizon, horizon * 0.96, horizon * 0.9);

  // Broad back-left wall, only a touch brighter than the floor.
  color += vec3(0.82, 0.84, 0.88) * 0.011 *
    studioPanelMask(direction, vec3(-0.82, 0.08, 0.57), vec2(1.35, 1.1), 0.22, spread);
  // Heavily feathered centre fill that barely lifts the bottom edge.
  color += vec3(1.0, 0.97, 0.91) * 0.22 *
    studioPanelMask(direction, vec3(0.0, -0.707, 0.707), vec2(0.38, 0.62), 0.18, spread);
  // The cool right key is dominant and keeps a more defined edge.
  color += vec3(0.76, 0.88, 1.0) * 20.0 *
    studioPanelMask(direction, vec3(0.612, 0.354, 0.707), vec2(0.5, 0.16), 0.035, spread);

  // Filmic compression, then the gamma-2.2 encode / sRGB decode round trip the
  // original baked asset went through.
  vec3 mapped = color / (vec3(1.0) + color);
  return srgbToLinear(pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2)));
}
`
