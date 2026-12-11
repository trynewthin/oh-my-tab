import type { SunCausticsSettings } from "@/lib/material/sun-caustics"
import {
  causticBufferGeometry,
  createCausticSampler,
} from "@/lib/material/sun-caustics-engine"
import { createSurfaceBuffer, createSurfaceCanvas } from "./surface-canvas"

export function createSunCausticsCanvas(
  canvas: HTMLCanvasElement,
  seed: number
) {
  const buffer = createSurfaceBuffer()
  if (!buffer) return null
  return createSurfaceCanvas<SunCausticsSettings>(
    canvas,
    seed,
    (ctx, frame, palette, params) => {
      const { cols, rows, step, y } = causticBufferGeometry(frame)
      const pixels = buffer.pixels(cols, rows)
      const sample = createCausticSampler(frame, palette, params, step * 2)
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
