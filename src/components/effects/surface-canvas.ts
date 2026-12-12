import {
  buildSurfacePalette,
  parseSurfaceHex,
  smoothstep,
  surfaceHiddenThreshold,
  type SurfaceColorMode,
  type SurfaceFrame,
  type SurfacePalette,
} from "@/lib/material/surface-math"

// Limit each backing store to 1536² pixels, including zoomed collection surfaces.
export function materialPixelRatio(width: number, height: number, scale = 1) {
  return Math.min(
    Math.min(2, window.devicePixelRatio || 1) * scale,
    4,
    1536 / Math.max(width, height)
  )
}

type SurfaceSettings = { colorMode: SurfaceColorMode; speed: number }
type SurfaceUpdate<Params> = Omit<
  SurfaceFrame,
  "seed" | "time" | "visibility"
> & {
  visualScale?: number
  color: string
  dark: boolean
  params: Params
}

export type SurfaceRenderer<Params> = {
  update: (surface: SurfaceUpdate<Params>) => void
  paint: (time: number | undefined, visibility: number) => void
}

function resolveColor(canvas: HTMLCanvasElement, color: string) {
  const rgb = parseSurfaceHex(color)
  if (rgb) return rgb
  const probe = document.createElement("canvas")
  probe.width = probe.height = 1
  const ctx = probe.getContext("2d")
  if (!ctx) return color
  ctx.fillStyle = getComputedStyle(canvas).color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return { r, g, b }
}

export function createSurfaceCanvas<Params extends SurfaceSettings>(
  canvas: HTMLCanvasElement,
  seed: number,
  draw: (
    ctx: CanvasRenderingContext2D,
    frame: SurfaceFrame,
    palette: SurfacePalette,
    params: Params,
    visualScale: number
  ) => void
): SurfaceRenderer<Params> | null {
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  let surface: SurfaceUpdate<Params> | undefined
  let palette: SurfacePalette
  let ratio = 1
  let lastTime: number | undefined
  let lastVisibility: number | undefined

  return {
    update(next) {
      ratio = materialPixelRatio(next.width, next.height, next.visualScale)
      const width = Math.round(next.width * ratio)
      const height = Math.round(next.height * ratio)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      surface = next
      palette = buildSurfacePalette(
        resolveColor(canvas, next.color),
        next.dark,
        next.params.colorMode
      )
      lastVisibility = undefined
    },
    paint(time, visibility) {
      if (!surface) return
      const { width, height, coverage, rowOffsetPx, params } = surface
      const hidden = visibility <= surfaceHiddenThreshold || coverage <= 0
      const opacity = hidden ? 0 : smoothstep(0, 1, visibility)
      const frameTime = !hidden && params.speed > 0 ? time : undefined
      if (lastVisibility === opacity && lastTime === frameTime) return
      lastVisibility = opacity
      lastTime = frameTime
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (hidden) return
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw(
        ctx,
        {
          width,
          height,
          coverage,
          rowOffsetPx,
          seed,
          time: frameTime,
          visibility,
        },
        palette,
        params,
        surface.visualScale ?? 1
      )
    },
  }
}

export function createSurfaceBuffer() {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  let image: ImageData | undefined
  return {
    pixels(cols: number, rows: number) {
      if (!image || image.width !== cols || image.height !== rows) {
        canvas.width = cols
        canvas.height = rows
        image = ctx.createImageData(cols, rows)
      }
      return image.data
    },
    draw(
      target: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number
    ) {
      if (!image) return
      ctx.putImageData(image, 0, 0)
      target.imageSmoothingEnabled = true
      target.imageSmoothingQuality = "high"
      target.drawImage(canvas, x, y, width, height)
    },
  }
}
