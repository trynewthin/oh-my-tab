import type { BurningFrameScope } from "./burning-clock"
import type { EffectStyle } from "@/lib/home"
import { cn } from "@/lib/utils"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import BurningSurface from "./burning-surface"
import BurningV2Surface from "./burning-v2-surface"
import SunCausticsSurface from "./sun-caustics-surface"
import TopoContourSurface from "./topo-contour-surface"

type EffectSurfaceProps = {
  color: string
  textureId: string
  effectStyle?: EffectStyle
  amplitude?: number
  textureRow?: number
  textureOffsetY?: number
  coverage?: number
  animated?: boolean
  visible?: boolean
  entrance?: boolean
  glass?: boolean
  transparent?: boolean
  thumbnail?: boolean
  scope?: BurningFrameScope
  className?: string
}

export default function EffectSurface({
  effectStyle: effectStyleOverride,
  amplitude,
  textureRow,
  ...props
}: EffectSurfaceProps) {
  const configuredEffectStyle = useHomeSettingsStore(
    (state) => state.tabTexture
  )
  const effectStyle = effectStyleOverride ?? configuredEffectStyle
  if (effectStyle === "burning")
    return (
      <BurningSurface
        {...props}
        amplitude={amplitude}
        textureRow={textureRow}
      />
    )
  if (effectStyle === "burning-v2") return <BurningV2Surface {...props} />
  if (effectStyle === "topo-contour") return <TopoContourSurface {...props} />
  if (effectStyle === "sun-caustics") return <SunCausticsSurface {...props} />
  return (
    <div
      aria-hidden="true"
      data-effect-phase={props.visible === false ? "hidden" : "visible"}
      data-effect-style="none"
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] [contain:layout_paint_style]",
        !props.transparent &&
          (props.glass ? "bg-card/55 backdrop-blur-xl" : "bg-card"),
        props.className
      )}
    />
  )
}
