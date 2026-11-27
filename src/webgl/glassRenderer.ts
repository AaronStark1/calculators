/**
 * three.js side of the prism: owns the WebGL2 context, the half-float scene
 * target and the four passes described in `glassShaders.ts`.
 */

import {
  AddEquation,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  CustomBlending,
  FrontSide,
  GLSL3,
  HalfFloatType,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  NoToneMapping,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RawShaderMaterial,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three'
import type { PerspectiveCamera } from 'three'
import {
  COMPOSITE_FRAGMENT,
  COPY_FRAGMENT,
  GLASS_ABSORPTION,
  GLASS_BACK_FRAGMENT,
  GLASS_FRONT_FRAGMENT,
  GLASS_IOR,
  GLASS_REFLECTION_STRENGTH,
  PRISM_VERTEX,
  SCREEN_VERTEX,
} from './glassShaders'
import { prismMeshData, prismPlanes, REFERENCE_SIDE } from './prismGeometry'
import type { PrismLayout } from './prismGeometry'
import { STUDIO_EXPOSURE } from './studio'

/** Page background (`--bg`, #151517) as display-referred sRGB. */
const BACKGROUND: readonly [number, number, number] = [0x15 / 255, 0x15 / 255, 0x17 / 255]

export interface GlassRenderer {
  /** False once a shader failed to build or the context was lost. */
  readonly healthy: boolean
  resize(layout: PrismLayout, dpr: number): void
  /** Draws one frame. The camera's matrices must already be up to date. */
  render(camera: PerspectiveCamera): void
  dispose(): void
}

/**
 * Returns `null` when WebGL2 is unavailable, so the caller can fall back to
 * the plain 2D light canvas.
 */
export const createGlassRenderer = (
  canvas: HTMLCanvasElement,
  lightCanvas: HTMLCanvasElement,
): GlassRenderer | null => {
  const context = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  })
  if (!context) return null

  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: false })
  } catch {
    return null
  }

  let healthy = true
  renderer.autoClear = false
  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.toneMapping = NoToneMapping
  renderer.debug.onShaderError = (gl, _program, vertexShader, fragmentShader) => {
    healthy = false
    console.error(
      'Prism shader failed to compile:',
      gl.getShaderInfoLog(vertexShader),
      gl.getShaderInfoLog(fragmentShader),
    )
  }
  const onContextLost = () => {
    healthy = false
  }
  canvas.addEventListener('webglcontextlost', onContextLost)

  // Half-float keeps the studio highlights above 1.0 until the front pass
  // rolls them off; fall back to 8-bit where it is not renderable.
  const floatTarget =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const target = new WebGLRenderTarget(1, 1, {
    type: floatTarget ? HalfFloatType : UnsignedByteType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  })

  const lightTexture = new CanvasTexture(lightCanvas)
  lightTexture.minFilter = LinearFilter
  lightTexture.magFilter = LinearFilter
  lightTexture.generateMipmaps = false
  lightTexture.premultiplyAlpha = true

  const viewProjection = new Matrix4()
  const resolution = new Vector2(1, 1)
  const glassUniforms = {
    uViewProj: { value: viewProjection },
    uCameraPos: { value: new Vector3() },
    uPlanes: { value: Array.from({ length: 5 }, () => new Vector4()) },
    uUnit: { value: 1 },
    uIor: { value: GLASS_IOR },
    uF0: { value: ((GLASS_IOR - 1) / (GLASS_IOR + 1)) ** 2 },
    uReflectionStrength: { value: GLASS_REFLECTION_STRENGTH },
    uExposure: { value: STUDIO_EXPOSURE },
  }

  const compositeMaterial = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
    uniforms: {
      uLight: { value: lightTexture },
      uBackground: { value: new Vector3(...BACKGROUND) },
    },
    depthTest: false,
    depthWrite: false,
  })
  const copyMaterial = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: COPY_FRAGMENT,
    uniforms: { uScene: { value: target.texture } },
    depthTest: false,
    depthWrite: false,
  })
  const backMaterial = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: PRISM_VERTEX,
    fragmentShader: GLASS_BACK_FRAGMENT,
    uniforms: glassUniforms,
    side: BackSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    // Premultiplied: the shader outputs (reflection × weight, weight).
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  })
  const frontMaterial = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: PRISM_VERTEX,
    fragmentShader: GLASS_FRONT_FRAGMENT,
    uniforms: {
      ...glassUniforms,
      uScene: { value: target.texture },
      uResolution: { value: resolution },
      uAbsorption: { value: new Vector3() },
    },
    side: FrontSide,
    depthTest: false,
    depthWrite: false,
  })

  const screenGeometry = new BufferGeometry()
  screenGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  )
  let prismGeometry = new BufferGeometry()
  const mesh = (geometry: BufferGeometry, material: RawShaderMaterial, order: number) => {
    const object = new Mesh(geometry, material)
    object.frustumCulled = false
    object.renderOrder = order
    return object
  }
  // Two draws per frame: [composite, back faces] into the target, then
  // [copy, front faces] to the screen. `renderOrder` fixes the order in each.
  const backPrism = mesh(prismGeometry, backMaterial, 1)
  const frontPrism = mesh(prismGeometry, frontMaterial, 1)
  const targetScene = new Scene().add(mesh(screenGeometry, compositeMaterial, 0), backPrism)
  const screenScene = new Scene().add(mesh(screenGeometry, copyMaterial, 0), frontPrism)

  // Every shader works from `uViewProj`, so three's own camera is a stand-in.
  const passCamera = new Camera()

  return {
    get healthy() {
      return healthy
    },

    resize(layout, dpr) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(layout.width, layout.height, false)
      const width = Math.max(1, Math.round(layout.width * dpr))
      const height = Math.max(1, Math.round(layout.height * dpr))
      target.setSize(width, height)
      resolution.set(width, height)
      // The light canvas changed size: force a fresh texture allocation.
      lightTexture.dispose()

      const { vertices, indices } = prismMeshData(layout.side, layout.depth, layout.fillet)
      const interleaved = new InterleavedBuffer(vertices, 6)
      prismGeometry.dispose()
      prismGeometry = new BufferGeometry()
      prismGeometry.setAttribute('position', new InterleavedBufferAttribute(interleaved, 3, 0))
      prismGeometry.setAttribute('normal', new InterleavedBufferAttribute(interleaved, 3, 3))
      prismGeometry.setIndex(new BufferAttribute(indices, 1))
      backPrism.geometry = prismGeometry
      frontPrism.geometry = prismGeometry

      const unit = layout.side / REFERENCE_SIDE
      glassUniforms.uUnit.value = unit
      prismPlanes(layout.side, layout.depth).forEach((plane, index) => {
        glassUniforms.uPlanes.value[index]!.set(...plane)
      })
      const absorption = frontMaterial.uniforms.uAbsorption!.value as Vector3
      absorption.set(...GLASS_ABSORPTION).divideScalar(unit)
    },

    render(camera) {
      if (!healthy) return
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      glassUniforms.uCameraPos.value.copy(camera.position)
      lightTexture.needsUpdate = true

      // 1 + 2: background ⊕ light, then the inner interface, into the target.
      renderer.setRenderTarget(target)
      renderer.render(targetScene, passCamera)
      // 3 + 4: resolve to the screen, then the outer interface on top.
      renderer.setRenderTarget(null)
      renderer.render(screenScene, passCamera)
    },

    dispose() {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      prismGeometry.dispose()
      screenGeometry.dispose()
      compositeMaterial.dispose()
      copyMaterial.dispose()
      backMaterial.dispose()
      frontMaterial.dispose()
      lightTexture.dispose()
      target.dispose()
      renderer.dispose()
      // Release the context now rather than waiting for garbage collection;
      // browsers cap the number of live WebGL contexts per page.
      renderer.forceContextLoss()
    },
  }
}
