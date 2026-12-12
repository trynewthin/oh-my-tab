import { createSunCausticsCanvas } from "@/components/effects/sun-caustics-canvas"
import { DEFAULT_SUN_CAUSTICS } from "@/lib/material/sun-caustics"
import { createCausticSampler } from "@/lib/material/sun-caustics-engine"
import { buildSurfacePalette } from "@/lib/material/surface-math"

// Compare premultiplied channels, since transparent RGB is undefined on readback.
function difference(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let total = 0
  let max = 0
  for (let i = 0; i < a.length; i++) {
    const alpha = i | 3
    const delta =
      i === alpha
        ? Math.abs(a[i] - b[i])
        : Math.abs(a[i] * a[alpha] - b[i] * b[alpha]) / 255
    total += delta
    max = Math.max(max, delta)
  }
  return { mean: total / a.length, max }
}

export async function probe() {
  const sources = new Set<HTMLCanvasElement>()
  const cases = []
  for (const dark of [true, false]) {
    for (const coverage of [65, 100]) {
      for (const color of ["#097ad5", "#9297a5", "#ffed00", "#02002a"]) {
        const width = coverage === 65 ? 286 : 260
        const height = coverage === 65 ? 60 : 48
        const rowOffsetPx = coverage === 65 ? 0 : 54
        const visibility = color === "#02002a" ? 0.53 : 1
        const params = {
          ...DEFAULT_SUN_CAUSTICS,
          dispersion: color === "#ffed00" ? 0 : 0.7,
        }
        const frame = {
          width,
          height,
          rowOffsetPx,
          coverage,
          dark,
          color,
          params,
        }
        const seed = 7913
        const time = 13.76
        const canvas = document.createElement("canvas")
        const ctx = canvas.getContext("2d")!
        const draw = ctx.drawImage
        ctx.drawImage = function (...args: Parameters<typeof draw>) {
          if (args[0] instanceof HTMLCanvasElement) sources.add(args[0])
          draw.apply(ctx, args)
        } as typeof draw
        const renderer = createSunCausticsCanvas(canvas, seed)!
        const render = () => {
          renderer.update(frame)
          renderer.paint(time, visibility)
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data
        }
        const gpu = render()
        ctx.drawImage = draw
        if (canvas.dataset.renderer !== "webgl2")
          throw new Error("Expected WebGL2")
        // Evaluate the CPU formula at the GPU pixel centers, before comparing
        // with the lower-resolution, interpolated production fallback.
        const sample = createCausticSampler(
          { ...frame, seed, time, visibility },
          buildSurfacePalette(color, dark, params.colorMode),
          params
        )
        const reference = document.createElement("canvas")
        const w = (reference.width = width * 1.5)
        const h = (reference.height = height * 1.5)
        const ref = reference.getContext("2d")!
        const image = ref.createImageData(w, h)
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            sample(
              (x + 0.5) / 1.5,
              (y + 0.5) / 1.5,
              image.data,
              (y * w + x) * 4
            )
        ref.putImageData(image, 0, 0)
        ctx.resetTransform()
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(reference, 0, 0, canvas.width, canvas.height)
        const cpu = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        cases.push({ gpu, render, canvas, formula: difference(gpu, cpu) })
      }
    }
  }
  const [source] = sources
  const gl = source.getContext("webgl2")!
  const extension = gl.getExtension("WEBGL_lose_context")!
  const event = (name: string) =>
    new Promise<void>((resolve) =>
      source.addEventListener(name, () => resolve(), { once: true })
    )
  const lost = event("webglcontextlost")
  extension.loseContext()
  await lost
  const errors = cases.map(({ gpu, render, canvas, formula }) => {
    const fallback = difference(gpu, render())
    return { formula, fallback, backend: canvas.dataset.renderer }
  })
  const restored = event("webglcontextrestored")
  // Chrome only accepts restoration once the loss event has finished dispatching.
  await new Promise((resolve) => setTimeout(resolve, 0))
  extension.restoreContext()
  await restored
  const recovery = difference(cases[0].gpu, cases[0].render())
  return {
    sources: sources.size,
    errors,
    recovery,
    backend: cases[0].canvas.dataset.renderer,
  }
}
