import { materialPixelRatio } from "./surface-canvas"
import type { BurningV2Settings } from "@/lib/material/burning-v2"
import {
  buildBurningV2Ramp,
  createBurningV2ColorScale,
  forEachBurningV2Cell,
  parseBurningV2Color,
} from "@/lib/material/burning-v2-engine"

type Surface = {
  width: number
  height: number
  visualScale?: number
  color: string
  dark: boolean
  coverage: number
  rowOffsetPx: number
  params: BurningV2Settings
}

function resolveColor(canvas: HTMLCanvasElement, color: string) {
  const rgb = parseBurningV2Color(color)
  if (rgb || !canvas.style.color) return rgb
  const computed = getComputedStyle(canvas).color
  const resolved = parseBurningV2Color(computed)
  if (resolved) return resolved

  // CSS variables may resolve to a modern color space such as OKLCH.
  const sample = document.createElement("canvas")
  sample.width = sample.height = 1
  const context = sample.getContext("2d")
  if (!context) return undefined
  context.fillStyle = computed
  context.fillRect(0, 0, 1, 1)
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data
  return [red, green, blue] as const
}

export function createBurningV2Canvas(canvas: HTMLCanvasElement, seed: number) {
  const context = canvas.getContext("2d")
  if (!context) return null
  let surface: Surface | undefined
  let resolution = 1
  let colorAt: (heat: number) => string

  return {
    update(next: Surface) {
      if (!next.width || !next.height) return
      const ratio = materialPixelRatio(
        next.width,
        next.height,
        next.visualScale
      )
      const width = Math.round(next.width * ratio)
      const height = Math.round(next.height * ratio)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      resolution = ratio
      surface = next

      const rgb = resolveColor(canvas, next.color)
      const ramp = buildBurningV2Ramp(
        rgb ?? next.color,
        next.params.colorMode,
        next.dark
      )
      colorAt = createBurningV2ColorScale(ramp, next.params.finish)
    },
    paint(time: number | undefined, visibility: number) {
      if (!surface) return
      const { cellSize } = surface.params
      context.clearRect(0, 0, canvas.width, canvas.height)
      let color = ""
      forEachBurningV2Cell({ ...surface, seed, time, visibility }, (cell) => {
        const nextColor = colorAt(cell.heat)
        if (nextColor !== color) {
          context.fillStyle = nextColor
          color = nextColor
        }
        context.globalAlpha = cell.alpha
        const inset = (cellSize - cell.size) / 2
        const x = Math.round((cell.x + inset) * resolution)
        const y = Math.round((cell.y + inset) * resolution)
        const size = Math.max(1, Math.round(cell.size * resolution))
        context.fillRect(x, y, size, size)
      })
    },
  }
}
