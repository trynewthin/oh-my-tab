import { MaterialScaleContext } from "./material-scale-context"
import { subscribeVisibleEffectFrame } from "./stack-visibility"
import { subscribeThemeChange } from "./theme-observer"
import {
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useVisualTransition } from "@/hooks/use-visual-transition"
import type { BurningV2Settings } from "@/lib/material/burning-v2"
import { cn } from "@/lib/utils"
import type { BurningFrameScope } from "@/components/effects/burning-clock"
import { textureSeed } from "@/components/effects/burning-texture"
import { createBurningV2Canvas } from "@/components/effects/burning-v2-canvas"

export default function BurningV2Surface({
  color,
  textureId,
  textureOffsetY = 0,
  coverage = 65,
  animated = false,
  visible = true,
  entrance = false,
  transparent = false,
  glass = false,
  thumbnail = false,
  params,
  scope,
  className,
}: {
  color: string
  textureId: string
  textureOffsetY?: number
  coverage?: number
  animated?: boolean
  visible?: boolean
  entrance?: boolean
  transparent?: boolean
  glass?: boolean
  thumbnail?: boolean
  params?: BurningV2Settings
  scope?: BurningFrameScope
  className?: string
}) {
  const settings = useHomeSettingsStore((state) => params ?? state.burningV2)
  const visualScale = useContext(MaterialScaleContext)
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createBurningV2Canvas>>(null)
  const latestTime = useRef<number | undefined>(undefined)
  const seed = textureSeed(textureId)
  const { progress, phase } = useVisualTransition(visible, {
    appear: entrance && !thumbnail,
  })
  const transitioning = phase === "entering" || phase === "exiting"
  const moving = animated && !thumbnail && settings.speed > 0
  const paint = useEffectEvent((time?: number) => {
    latestTime.current = moving ? time : undefined
    renderer.current?.paint(latestTime.current, progress.current.value)
  })
  const refresh = useEffectEvent(() => {
    const element = canvas.current
    if (!element || !element.clientWidth || !element.clientHeight) return
    renderer.current?.update({
      visualScale,
      width: element.clientWidth,
      height: element.clientHeight,
      color,
      dark: document.documentElement.classList.contains("dark"),
      coverage,
      rowOffsetPx: textureOffsetY,
      params: settings,
    })
    paint(latestTime.current)
  })

  useLayoutEffect(() => {
    const element = canvas.current
    if (!element) return
    const effect = createBurningV2Canvas(element, seed)
    if (!effect) return
    renderer.current = effect
    const resize = new ResizeObserver(() => refresh())
    resize.observe(element)
    const stopTheme = subscribeThemeChange(() => refresh())
    return () => {
      resize.disconnect()
      stopTheme()
      renderer.current = null
    }
  }, [seed])

  useLayoutEffect(() => {
    refresh()
  }, [color, coverage, seed, settings, textureOffsetY, visualScale])

  useEffect(() => {
    const element = canvas.current
    if (!element || !renderer.current) return
    if (phase === "hidden" || coverage <= 0 || (!moving && !transitioning)) {
      paint()
      return
    }
    let unsubscribe: (() => void) | undefined
    const pause = () => {
      unsubscribe?.()
      unsubscribe = undefined
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          unsubscribe ??= subscribeVisibleEffectFrame(
            element,
            (time) => paint(time),
            {
              smooth: transitioning,
              scope,
            }
          )
        } else pause()
      },
      { rootMargin: "100px" }
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      pause()
    }
  }, [coverage, moving, phase, scope, seed, transitioning])

  return (
    <div
      aria-hidden="true"
      data-effect-style="burning-v2"
      data-effect-phase={phase}
      data-burning-entrance={phase === "entering" ? "running" : undefined}
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] [contain:layout_paint_style]",
        !transparent && (glass ? "bg-card/55 backdrop-blur-xl" : "bg-card"),
        className
      )}
    >
      <canvas
        ref={canvas}
        data-burning-v2-canvas
        className="absolute inset-0 h-full w-full"
        style={{ color }}
      />
    </div>
  )
}
