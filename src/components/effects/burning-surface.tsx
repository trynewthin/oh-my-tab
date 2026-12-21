import {
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react"
import type { BurningFrameScope } from "@/components/effects/burning-clock"
import { createBurningCanvas } from "@/components/effects/burning-canvas"
import { textureSeed } from "@/components/effects/burning-texture"
import { useVisualTransition } from "@/hooks/use-visual-transition"
import { cn } from "@/lib/utils"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { MaterialScaleContext } from "./material-scale-context"
import { subscribeVisibleEffectFrame } from "./stack-visibility"
import { subscribeThemeChange } from "./theme-observer"

export default function BurningSurface({
  color,
  textureId,
  amplitude: amplitudeOverride,
  textureRow = 0,
  coverage = 65,
  animated = false,
  visible = true,
  entrance = false,
  glass = false,
  transparent = false,
  thumbnail = false,
  scope,
  className,
}: {
  color: string
  textureId: string
  amplitude?: number
  textureRow?: number
  coverage?: number
  animated?: boolean
  visible?: boolean
  entrance?: boolean
  glass?: boolean
  transparent?: boolean
  thumbnail?: boolean
  scope?: BurningFrameScope
  className?: string
}) {
  const amplitude = useHomeSettingsStore(
    (state) => amplitudeOverride ?? state.burningAmplitude
  )
  const visualScale = useContext(MaterialScaleContext)
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createBurningCanvas>>(null)
  const latestTime = useRef<number | undefined>(undefined)
  const seed = textureSeed(textureId)
  const { progress, phase } = useVisualTransition(visible, {
    appear: entrance && !thumbnail,
  })
  const transitioning = phase === "entering" || phase === "exiting"
  const moving = animated && !thumbnail && amplitude > 0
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
      coverage,
      textureRow,
      amplitude,
    })
    paint(latestTime.current)
  })

  useLayoutEffect(() => {
    const element = canvas.current
    if (!element) return
    const effect = createBurningCanvas(element, seed)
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
  }, [amplitude, color, coverage, seed, textureRow, visualScale])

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
      data-burning-entrance={phase === "entering" ? "running" : undefined}
      data-effect-phase={phase}
      data-effect-style="burning"
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] [contain:layout_paint_style]",
        !transparent && (glass ? "bg-card/55 backdrop-blur-xl" : "bg-card"),
        className
      )}
    >
      <div
        className="absolute inset-y-0 right-0 overflow-hidden"
        style={{ width: `${coverage}%` }}
      >
        <canvas
          ref={canvas}
          data-burning-canvas
          className="absolute inset-0 h-full w-full"
          style={{ color }}
        />
      </div>
    </div>
  )
}
