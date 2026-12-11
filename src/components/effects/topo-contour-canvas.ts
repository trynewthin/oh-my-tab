import type { TopoContourSettings } from "@/lib/material/topo-contour"
import {
  createTopoHeightSampler,
  fillTopoWash,
  forEachTopoSegment,
  topoContourLevel,
  topoGridGeometry,
} from "@/lib/material/topo-contour-engine"
import { smoothstep } from "@/lib/material/surface-math"
import { createSurfaceBuffer, createSurfaceCanvas } from "./surface-canvas"

export function createTopoContourCanvas(
  canvas: HTMLCanvasElement,
  seed: number
) {
  const buffer = createSurfaceBuffer()
  let grid = new Float32Array(0)
  return createSurfaceCanvas<TopoContourSettings>(
    canvas,
    seed,
    (ctx, frame, palette, params) => {
      const geometry = topoGridGeometry(frame)
      const { cols, rows, step, y } = geometry
      if (grid.length !== cols * rows) grid = new Float32Array(cols * rows)
      const heightAt = createTopoHeightSampler(frame, params)
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          grid[row * cols + col] = heightAt(col * step, y + row * step)
        }
      }
      ctx.save()
      ctx.globalAlpha = smoothstep(0, 1, frame.visibility)
      if (params.shading === "terrace" && buffer) {
        fillTopoWash(grid, buffer.pixels(cols, rows), palette, params.contrast)
        // ImageData samples are pixel centers, while Marching Squares uses vertices.
        buffer.draw(ctx, -step / 2, y - step / 2, cols * step, rows * step)
      }
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      const segment = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
      }
      for (let index = 0; index < params.density; index++) {
        const { elevation, width, color, alpha } = topoContourLevel(
          index,
          params.density,
          palette,
          params.contrast
        )
        ctx.lineWidth = width
        ctx.strokeStyle = `rgba(${color.r},${color.g},${color.b},${alpha})`
        ctx.beginPath()
        forEachTopoSegment(grid, geometry, elevation, segment)
        ctx.stroke()
      }
      ctx.restore()
    }
  )
}
