import type { SunCausticsSettings } from "@/lib/material/sun-caustics"
import {
  causticBufferGeometry,
  createCausticBuffers,
  createCausticSampler,
} from "@/lib/material/sun-caustics-engine"
import { drawSunCausticsWebGL } from "./sun-caustics-webgl"
import { createSurfaceBuffer, createSurfaceCanvas } from "./surface-canvas"

export function createSunCausticsCanvas(
  canvas: HTMLCanvasElement,
  seed: number
) {
  let buffer: ReturnType<typeof createSurfaceBuffer>
  const layers = createCausticBuffers()
  return createSurfaceCanvas<SunCausticsSettings>(
    canvas,
    seed,
    (ctx, frame, palette, params, visualScale) => {
      const accelerated = drawSunCausticsWebGL(
        ctx,
        frame,
        palette,
        params,
        visualScale
      )
      const renderer = accelerated ? "webgl2" : "canvas2d"
      if (canvas.dataset && canvas.dataset.renderer !== renderer)
        canvas.dataset.renderer = renderer
      if (accelerated) return
      buffer ??= createSurfaceBuffer()
      if (!buffer) return
      const { cols, rows, step, y } = causticBufferGeometry(frame)
      const pixels = buffer.pixels(cols, rows)
      const sample = createCausticSampler(
        frame,
        palette,
        params,
        step * 2,
        layers
      )
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          sample(
            (col + 0.5) * step,
            y + (row + 0.5) * step,
            pixels,
            (row * cols + col) * 4
          )
        }
      }
      buffer.draw(ctx, 0, y, cols * step, rows * step)
    }
  )
}
