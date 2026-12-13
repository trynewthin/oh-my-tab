import { useMemo } from "react"
import type { ComponentProps, RefObject } from "react"
import {
  createFairIsleTexture,
  fairIsleTileGeometry,
  type FairIsleTexture,
} from "@/lib/material/fair-isle"
import type { MaterialConfig, MaterialParams } from "@/lib/material/registry"
import BurningV2Surface from "./burning-v2-surface"
import EffectSurface from "./effect-surface"
import LiquidGlassSurface from "./liquid-glass-surface"
import SunCausticsSurface from "./sun-caustics-surface"
import TopoContourSurface from "./topo-contour-surface"

export type FairIslePreview = {
  texture: FairIsleTexture
  offset?: { x: number; y: number }
}

function FairIsleSurface({
  params,
  preview,
  thumbnail,
}: {
  params: MaterialParams<"fair-isle">
  preview?: FairIslePreview
  thumbnail: boolean
}) {
  const previewTexture = preview?.texture
  const texture = useMemo(
    () => previewTexture ?? createFairIsleTexture(params),
    [previewTexture, params]
  )
  const stitch = thumbnail ? Math.min(params.stitchSize, 4) : params.stitchSize
  const tile = fairIsleTileGeometry(texture, stitch)
  const { x, y } = preview?.offset ?? { x: 0, y: 0 }
  return (
    <div
      aria-hidden="true"
      data-effect-style="fair-isle"
      className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] bg-repeat"
      style={{
        backgroundImage: texture.backgroundImage,
        backgroundSize: `${tile.width}px ${tile.height}px`,
        backgroundPosition: `calc(50% + ${x}px) ${tile.top + y}px`,
      }}
    />
  )
}

export default function MaterialSurface({
  material,
  thumbnail = false,
  fairIsle,
  liquidGlassSample,
  liquidGlassPointerTarget,
  ...props
}: Omit<ComponentProps<typeof EffectSurface>, "effectStyle" | "amplitude"> & {
  material: MaterialConfig
  thumbnail?: boolean
  fairIsle?: FairIslePreview
  liquidGlassSample?: boolean
  liquidGlassPointerTarget?: RefObject<HTMLElement | null>
}) {
  if (material.id === "none") return null
  if (material.id === "liquid-glass") {
    return (
      <LiquidGlassSurface
        settings={material.params}
        sample={liquidGlassSample}
        pointerTarget={liquidGlassPointerTarget}
      />
    )
  }
  if (material.id === "fair-isle") {
    return (
      <FairIsleSurface
        params={material.params}
        preview={fairIsle}
        thumbnail={thumbnail}
      />
    )
  }
  if (material.id === "burning-v2") {
    return (
      <BurningV2Surface
        {...props}
        params={material.params}
        thumbnail={thumbnail}
      />
    )
  }
  if (material.id === "topo-contour") {
    return (
      <TopoContourSurface
        {...props}
        params={material.params}
        thumbnail={thumbnail}
      />
    )
  }
  if (material.id === "sun-caustics") {
    return (
      <SunCausticsSurface
        {...props}
        params={material.params}
        thumbnail={thumbnail}
      />
    )
  }
  return (
    <EffectSurface
      {...props}
      effectStyle={material.id}
      amplitude={material.params.amplitude}
    />
  )
}
