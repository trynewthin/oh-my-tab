import { isDocumentHidden } from "@/lib/environment/visibility-motion"
import { acquirePixiRenderer, presentPixi } from "@/lib/pixi/shared-renderer"
import { createBurningSampler } from "./burning-texture"
import { createParticleSampler } from "./particle-texture"
import {
  TEXTURE_CELL_SIZE,
  TEXTURE_STEP,
  type TextureGrid,
} from "./texture-grid"

export type PixiEffect = {
  update: (color: string, grid: TextureGrid) => boolean
  paint: (
    time: number | undefined,
    visibility: number,
    amplitude: number
  ) => boolean
  dispose: () => void
}
export function createPixiEffect(
  region: HTMLElement,
  color: string,
  seed: number,
  geometry: TextureGrid,
  textureRow: number,
  mode: "burning" | "particles",
  fill = 0
): PixiEffect {
  const canvas = document.createElement("canvas")
  canvas.style.cssText = "position:absolute;top:0;left:0"
  canvas.setAttribute("aria-hidden", "true")
  canvas.dataset[mode === "burning" ? "burningCanvas" : "particleCanvas"] = ""
  canvas.dataset.renderer = "pixi"
  const grid = region.firstElementChild as HTMLElement
  const previous = grid.style.visibility
  const lease = acquirePixiRenderer()
  let stopped = false
  let failed = false
  let released = false
  let disposeScene: (() => void) | undefined
  let draw: (() => boolean) | undefined
  let latest: [number | undefined, number, number] = [undefined, 1, 1]
  let { columns, rows } = geometry
  let burning = createBurningSampler(seed, columns, fill)
  let updateScene:
    | ((previous: { color: string; columns: number; rows: number }) => void)
    | undefined
  const release = () => {
    if (released) return
    released = true
    lease.release()
  }
  const fail = () => {
    if (failed) return
    failed = true
    canvas.remove()
    canvas.width = canvas.height = 0
    try {
      disposeScene?.()
    } catch {
      // A WebGL failure can leave the scene partially built; the DOM texture
      // below stays the authoritative fallback.
    }
    disposeScene = undefined
    release()
    grid.style.visibility = previous
  }
  void Promise.all([lease.ready, import("pixi.js")])
    .then(([renderer, { Container, Sprite, Texture }]) => {
      if (stopped) return
      // Size can change while the renderer loads, before updateScene exists.
      burning = createBurningSampler(seed, columns, fill)
      const stage = new Container()
      const createCells = () =>
        Array.from({ length: rows * columns }, (_, index) => {
          const x = index % columns,
            y = Math.floor(index / columns)
          const sprite = new Sprite(Texture.WHITE)
          sprite.tint = color
          stage.addChild(sprite)
          return {
            x,
            y,
            sprite,
            sample:
              mode === "particles"
                ? createParticleSampler(seed, x, textureRow + y, columns, fill)
                : null,
          }
        })
      const cells = createCells()
      updateScene = (previous) => {
        if (previous.columns !== columns || previous.rows !== rows) {
          burning = createBurningSampler(seed, columns, fill)
          stage.removeChildren().forEach((child) => child.destroy())
          cells.splice(0, cells.length, ...createCells())
          return
        }
        if (previous.color !== color)
          cells.forEach(({ sprite }) => {
            sprite.tint = color
          })
      }
      region.append(canvas)
      grid.style.visibility = "hidden"
      disposeScene = () => stage.destroy({ children: true })
      draw = () => {
        if (stopped || failed) return false
        if (isDocumentHidden()) return true
        const [time, visibility, amplitude] = latest
        for (const { x, y, sprite, sample } of cells) {
          const { alpha, dx, dy, scale } = sample
            ? sample(time, visibility, amplitude)
            : burning(x, textureRow + y, time, visibility, amplitude)
          sprite.visible = alpha > 0
          if (!sprite.visible) continue
          sprite.alpha = alpha
          const scaled = TEXTURE_CELL_SIZE * scale
          const left = geometry.left + x * TEXTURE_STEP
          const top = geometry.top + y * TEXTURE_STEP
          sprite.position.set(
            sample ? left + TEXTURE_CELL_SIZE / 2 + dx - scaled / 2 : left,
            sample ? top + TEXTURE_CELL_SIZE / 2 + dy - scaled / 2 : top
          )
          sprite.width = sprite.height = scaled
        }
        try {
          presentPixi(
            renderer,
            stage,
            canvas,
            Math.ceil(geometry.width),
            Math.ceil(geometry.height)
          )
          return true
        } catch {
          fail()
          return false
        }
      }
      draw()
    })
    .catch(fail)
  return {
    update(nextColor: string, nextGrid: TextureGrid) {
      const previous = { color, columns, rows }
      color = nextColor
      geometry = nextGrid
      columns = nextGrid.columns
      rows = nextGrid.rows
      updateScene?.(previous)
      return draw?.() ?? !failed
    },
    paint(time: number | undefined, visibility: number, amplitude: number) {
      latest = [time, visibility, amplitude]
      return draw?.() ?? !failed
    },
    dispose() {
      stopped = true
      canvas.remove()
      canvas.width = canvas.height = 0
      try {
        disposeScene?.()
      } catch {
        // A failed Pixi scene may already be partially destroyed.
      }
      disposeScene = undefined
      release()
      grid.style.visibility = previous
    },
  }
}
