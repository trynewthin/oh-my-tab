import { CaretDown, CaretUp } from "@phosphor-icons/react"
import useEmblaCarousel from "embla-carousel-react"
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react"
import { useTranslation } from "react-i18next"
import MaterialSurface, {
  type FairIslePreview,
} from "@/components/effects/material-surface"
import { Button } from "@/components/ui/button"
import {
  materialRegistry,
  materialStyles,
  type MaterialStyle,
  type MaterialConfigs,
} from "@/lib/material/registry"
import "./glass-preview-backdrop.css"

const arrowClassName =
  "absolute left-1/2 z-10 grid h-6 w-10 -translate-x-1/2 cursor-pointer place-items-center rounded-(--ui-radius-button) text-foreground/80 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
const wheelStepInterval = 120

export type MaterialCarouselHandle = {
  scrollToStyle: (style: MaterialStyle) => void
}

export default function MaterialCarousel({
  ref,
  color,
  fairIsle,
  materials,
  value,
  onChange,
  configurationId,
}: {
  ref?: Ref<MaterialCarouselHandle>
  color: string
  fairIsle: FairIslePreview
  materials: MaterialConfigs
  value: MaterialStyle
  onChange: (value: MaterialStyle) => void
  configurationId: string
}) {
  const { t } = useTranslation()
  const catalogRef = useRef<HTMLDivElement>(null)
  const [startIndex] = useState(() => materialStyles.indexOf(value))
  const [viewportRef, carousel] = useEmblaCarousel({
    axis: "y",
    align: "start",
    loop: true,
    startIndex,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  })

  useImperativeHandle(
    ref,
    () => ({
      scrollToStyle: (style) =>
        carousel?.scrollTo(materialStyles.indexOf(style)),
    }),
    [carousel]
  )

  useEffect(() => {
    const catalog = catalogRef.current
    if (!catalog || !carousel) return
    let lastStepAt = -Infinity

    const handleWheel = (event: WheelEvent) => {
      if (
        !event.cancelable ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey
      )
        return
      if (!event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return
      const forward = event.deltaY > 0
      if (forward ? !carousel.canScrollNext() : !carousel.canScrollPrev())
        return

      event.preventDefault()
      // Trackpad bursts should not advance one slide per wheel event.
      if (event.timeStamp - lastStepAt < wheelStepInterval) return
      lastStepAt = event.timeStamp
      if (forward) carousel.scrollNext()
      else carousel.scrollPrev()
    }

    catalog.addEventListener("wheel", handleWheel, { passive: false })
    return () => catalog.removeEventListener("wheel", handleWheel)
  }, [carousel])

  return (
    <div
      ref={catalogRef}
      role="group"
      aria-label={t("settings.material.catalog")}
      className="relative isolate h-full min-w-0 [--settings-control-image:none]"
    >
      <button
        type="button"
        className={`${arrowClassName} top-0`}
        aria-label={t("settings.material.previous")}
        onClick={() => carousel?.scrollPrev()}
      >
        <CaretUp aria-hidden="true" weight="bold" className="size-4" />
      </button>
      <div
        ref={viewportRef}
        data-material-carousel-viewport
        className="h-full overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_1.5rem,black_calc(100%_-_1.5rem),transparent)]"
      >
        <div className="-mt-2 flex h-full touch-pan-x touch-pinch-zoom flex-col select-none">
          {materialStyles.map((style) => (
            <div key={style} className="min-w-0 shrink-0 pt-2">
              <Button
                type="button"
                variant="outline"
                aria-pressed={style === value}
                aria-controls={configurationId}
                className="relative isolate flex h-[clamp(3rem,10svh,4.5rem)] w-full cursor-pointer items-end justify-start overflow-hidden border-ui-border-panel bg-muted bg-none p-0 text-left focus-visible:ring-inset aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary aria-pressed:ring-inset dark:bg-muted"
                onClick={() => onChange(style)}
              >
                {style !== "none" && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden [clip-path:inset(0_round_max(0px,calc(var(--ui-radius-button)_-_1px)))]"
                  >
                    {style === "liquid-glass" ? (
                      <>
                        <div className="glass-preview-backdrop absolute inset-0" />
                        <div className="absolute inset-x-[16%] top-1.5 bottom-7 rounded-(--ui-radius-control)">
                          <MaterialSurface
                            material={materials[style]}
                            color={color}
                            textureId="settings-material-thumbnail-liquid-glass"
                          />
                        </div>
                      </>
                    ) : (
                      <MaterialSurface
                        color={color}
                        textureId={`settings-material-thumbnail-${style}`}
                        material={materials[style]}
                        coverage={100}
                        thumbnail
                        fairIsle={fairIsle}
                        transparent
                      />
                    )}
                  </div>
                )}
                <span className="relative flex h-6 w-full items-center bg-background/78 px-2 text-xs font-medium text-foreground backdrop-blur-md">
                  <span className="truncate">
                    {t(materialRegistry[style].labelKey)}
                  </span>
                </span>
              </Button>
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={`${arrowClassName} bottom-0`}
        aria-label={t("settings.material.next")}
        onClick={() => carousel?.scrollNext()}
      >
        <CaretDown aria-hidden="true" weight="bold" className="size-4" />
      </button>
    </div>
  )
}
