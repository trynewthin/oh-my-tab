import type { SunCausticsSettings } from "@/lib/material/sun-caustics"
import type {
  SurfaceFrame,
  SurfacePalette,
  SurfaceRgb,
} from "@/lib/material/surface-math"

const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

// Keep the two Worley layers and both lighting models in sync with createCausticSampler.
const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 pixelSize, lastCenter;
uniform float top, rowOffset, width, coverage, visibility;
uniform float time, cell, sharpness, secondWeight, intensity;
uniform int seed;
uniform bool dark;
uniform vec3 base, accent, bright, deep;
out vec4 color;

float hash2i(ivec2 p, int s) {
  uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(s) * 1442695041u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h = h ^ (h >> 16u);
  return float(h) / 4294967296.0;
}

vec2 worley(vec2 p, float t, int s) {
  vec2 nearest = vec2(99.0);
  for (int y = -1; y <= 1; ++y) {
    for (int x = -1; x <= 1; ++x) {
      ivec2 q = ivec2(floor(p)) + ivec2(x, y);
      float phase = t * (0.65 + hash2i(q, s + 97) * 0.65);
      vec2 point = vec2(q) + 0.5 + 0.37 * vec2(
        sin(phase + hash2i(q, s) * 6.2831),
        cos(phase * 0.87 + hash2i(q, s + 47) * 6.2831));
      vec2 delta = point - p;
      float d = dot(delta, delta);
      nearest = vec2(min(nearest.x, d), min(nearest.y, max(nearest.x, d)));
    }
  }
  vec2 r = sqrt(nearest);
  return vec2(r.y - r.x, r.x);
}

float coverageMask(float x) {
  if (coverage >= 99.0) return 1.0;
  float start = clamp(1.0 - coverage / 100.0 - 0.1, -0.05, 0.85);
  float end = clamp(1.0 - coverage / 100.0 + 0.42, start + 0.25, 1.0);
  return smoothstep(start, end, x / max(1.0, width));
}

void main() {
  vec2 p = min(vec2(gl_FragCoord.x, top - gl_FragCoord.y), lastCenter) * pixelSize;
  p.y += rowOffset;
  float env = coverageMask(p.x);
  if (env <= 0.005) {
    color = vec4(0.0);
    return;
  }
  vec2 wave = worley(p / cell + time * vec2(0.08, -0.06), time, seed);
  float r1 = exp(-sharpness * wave.x);
  float r2 = 0.0;
  if (secondWeight > 0.0) {
    vec2 second = worley(p / (cell * 1.42) + time * vec2(-0.05, 0.07) + vec2(4.3, 2.1),
                         time * 0.82, seed + 131);
    r2 = exp(-sharpness * 0.82 * second.x) * secondWeight;
  }
  float ridge = clamp(r1 * 0.72 + r2 * 0.52, 0.0, 1.35);
  float sparkle = pow(clamp(r1 * r2 * 2.4 + max(0.0, ridge - 0.65) * secondWeight, 0.0, 1.0), 1.6);
  float basin = clamp(1.0 - wave.y * 1.15, 0.0, 1.0);
  vec3 rgb = mix(base, accent, clamp(r2 * (dark ? 0.7 : 0.65), 0.0, 1.0));
  float alpha;
  if (dark) {
    float highlight = clamp(sparkle * 0.9 + pow(ridge, 2.4) * 0.45, 0.0, 1.0);
    rgb = mix(rgb, bright, highlight);
    alpha = 0.05 + basin * 0.09 + ridge * 0.52 + sparkle * 0.34;
  } else {
    float edge = (wave.x - 0.11) * 14.0;
    float shadow = exp(-edge * edge) * 0.45;
    float crest = pow(clamp(ridge, 0.0, 1.0), 2.5) * 0.42 + sparkle * 0.35;
    rgb = mix(mix(rgb, deep, shadow), vec3(255.0), crest);
    alpha = 0.14 + basin * 0.1 + ridge * 0.44 + shadow * 0.16;
  }
  float a = clamp(alpha * env * intensity, 0.0, 0.92) * smoothstep(0.0, 1.0, visibility);
  color = vec4(round(rgb) / 255.0 * a, a);
}`

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  if (!program) return null
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) {
      gl.deleteProgram(program)
      return null
    }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  gl.disable(gl.DITHER)
  const locations = new Map<string, WebGLUniformLocation | null>()
  const location = (name: string) => {
    if (!locations.has(name))
      locations.set(name, gl.getUniformLocation(program, name))
    return locations.get(name) ?? null
  }
  function rgb(name: string, value: SurfaceRgb) {
    gl.uniform3f(location(name), value.r, value.g, value.b)
  }
  return (
    frame: SurfaceFrame,
    palette: SurfacePalette,
    params: SunCausticsSettings,
    w: number,
    h: number
  ) => {
    gl.uniform2f(location("pixelSize"), frame.width / w, frame.height / h)
    gl.uniform2f(location("lastCenter"), w - 0.5, h - 0.5)
    gl.uniform1f(location("top"), gl.drawingBufferHeight)
    gl.uniform1f(location("rowOffset"), frame.rowOffsetPx)
    gl.uniform1f(location("width"), frame.width)
    gl.uniform1f(location("coverage"), frame.coverage)
    gl.uniform1f(location("visibility"), frame.visibility)
    gl.uniform1f(location("time"), (frame.time ?? 2.4) * params.speed)
    gl.uniform1f(location("cell"), 30 * params.scale)
    gl.uniform1f(location("sharpness"), 6.2 + params.sharpness * 4.2)
    gl.uniform1f(location("secondWeight"), params.dispersion / 0.7)
    gl.uniform1f(location("intensity"), params.intensity)
    gl.uniform1i(location("seed"), frame.seed)
    gl.uniform1i(location("dark"), Number(palette.isDark))
    rgb("base", palette.base)
    rgb("accent", palette.accent)
    rgb("bright", palette.bright)
    rgb("deep", palette.deep)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

function createRenderer() {
  const canvas = document.createElement("canvas")
  const gl = canvas.getContext("webgl2", {
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  })
  if (!gl) return null
  let draw: ReturnType<typeof createProgram> | undefined
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault()
    draw = null
  })
  canvas.addEventListener("webglcontextrestored", () => {
    draw = undefined
  })
  return (
    ctx: CanvasRenderingContext2D,
    frame: SurfaceFrame,
    palette: SurfacePalette,
    params: SunCausticsSettings,
    visualScale: number
  ) => {
    if (gl.isContextLost()) return false
    if (draw === undefined) draw = createProgram(gl)
    if (!draw) return false
    const { width, height } = frame
    const ratio = Math.min(
      Math.min(1.5, window.devicePixelRatio || 1) * visualScale,
      1024 / Math.max(width, height)
    )
    const w = Math.max(1, Math.round(width * ratio))
    const h = Math.max(1, Math.round(height * ratio))
    // Grow only. Render into the top-left crop so mixed card sizes share storage.
    if (canvas.width < w) canvas.width = w
    if (canvas.height < h) canvas.height = h
    if (
      gl.drawingBufferWidth !== canvas.width ||
      gl.drawingBufferHeight !== canvas.height
    )
      return false
    // Bicubic sampling can reach two texels beyond the drawImage crop.
    // Duplicate the final row/column there instead of leaking a previous card.
    const paddedHeight = Math.min(canvas.height, h + 2)
    gl.viewport(
      0,
      canvas.height - paddedHeight,
      Math.min(canvas.width, w + 2),
      paddedHeight
    )
    draw(frame, palette, params, w, h)
    if (gl.isContextLost()) return false
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(canvas, 0, 0, w, h, 0, 0, width, height)
    return true
  }
}

let renderer: ReturnType<typeof createRenderer> | undefined

export function drawSunCausticsWebGL(
  ctx: CanvasRenderingContext2D,
  frame: SurfaceFrame,
  palette: SurfacePalette,
  params: SunCausticsSettings,
  visualScale: number
) {
  try {
    if (renderer === undefined) renderer = createRenderer()
    return renderer?.(ctx, frame, palette, params, visualScale) ?? false
  } catch {
    renderer = null
    return false
  }
}
