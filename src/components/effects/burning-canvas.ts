import { createBurningSampler } from "./burning-texture"
import { materialPixelRatio } from "./surface-canvas"
import {
  TEXTURE_CELL_SIZE,
  TEXTURE_STEP,
  textureGrid,
  type TextureGrid,
} from "./texture-grid"

export type BurningSurfaceParams = {
  width: number
  height: number
  visualScale?: number
  color: string
  coverage: number
  textureRow: number
  amplitude: number
}

function resolveColor(canvas: HTMLCanvasElement, color: string) {
  if (!color.includes("var(")) return color
  return getComputedStyle(canvas).color || color
}

export function createBurningCanvas(canvas: HTMLCanvasElement, seed: number) {
  const context = canvas.getContext("2d")
  if (!context) return null
  let surface: BurningSurfaceParams | undefined
  let geometry: TextureGrid | undefined
  let resolution = 1
  let fillStyle = ""
  let fill = -1
  let columns = -1
  let sampler: ReturnType<typeof createBurningSampler> | undefined

  return {
    update(next: BurningSurfaceParams) {
      if (!next.width || !next.height) return
      const ratio = materialPixelRatio(
        next.width,
        next.height,
        next.visualScale
      )
      const width = Math.max(1, Math.round(next.width * ratio))
      const height = Math.max(1, Math.round(next.height * ratio))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      resolution = ratio
      surface = next
      geometry = textureGrid(next.width, next.height)
      fillStyle = resolveColor(canvas, next.color)
      const nextFill = Math.min(1, Math.max(0, (next.coverage - 65) / 35))
      if (!sampler || columns !== geometry.columns || fill !== nextFill) {
        columns = geometry.columns
        fill = nextFill
        sampler = createBurningSampler(seed, columns, fill)
      }
    },
    paint(time: number | undefined, visibility: number) {
      if (!surface || !geometry || !sampler) return
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (visibility <= 0 || surface.coverage <= 0) return
      context.setTransform(resolution, 0, 0, resolution, 0, 0)
      context.fillStyle = fillStyle
      const { textureRow, amplitude } = surface
      for (let y = 0; y < geometry.rows; y++) {
        for (let x = 0; x < geometry.columns; x++) {
          const { alpha, scale } = sampler(
            x,
            textureRow + y,
            time,
            visibility,
            amplitude
          )
          if (alpha <= 0) continue
          context.globalAlpha = alpha
          const size = TEXTURE_CELL_SIZE * scale
          context.fillRect(
            geometry.left + x * TEXTURE_STEP,
            geometry.top + y * TEXTURE_STEP,
            size,
            size
          )
        }
      }
      context.globalAlpha = 1
    },
  }
}
