import { Pause, Play, Sparkle } from "@phosphor-icons/react"
import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import MaterialSurface, {
  type FairIslePreview,
} from "@/components/effects/material-surface"
import AppearancePreviewStage, {
  AppearancePreviewFrame,
} from "@/components/settings/personalization/appearance-preview-stage"
import { previewBookmarks } from "@/components/settings/personalization/preview-bookmarks"
import PreviewTab from "@/components/settings/personalization/preview-tab"
import SurfaceScope from "@/components/ui/surface-scope"
import type {
  MaterialConfigs,
  TunableMaterialStyle,
} from "@/lib/material/registry"
import { cn } from "@/lib/utils"
import "./glass-preview-backdrop.css"

const samplePalette = ["#2ea8a0", "#4f7ef7", "#9b6bff", "#f97316", "#9297a5"]

const burningRibbons = [
  ["home", "tempo", "sunny", "studio"],
  ["orbit", "bloom", "folio", "palette"],
] as const

const hudIconPill =
  "pointer-events-auto inline-flex size-7 items-center justify-center rounded-full border border-ui-border-panel bg-background/82 text-foreground shadow-xs backdrop-blur-md transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-ring"

function PreviewColorSwatches({
  accentColor,
  value,
  onChange,
}: {
  accentColor: string
  value: string
  onChange: (color: string) => void
}) {
  const { t } = useTranslation()
  const swatches = [
    accentColor,
    ...samplePalette.filter(
      (hex) => hex.toLowerCase() !== accentColor.toLowerCase()
    ),
  ].slice(0, 5)
  return (
    <div
      role="group"
      aria-label={t("settings.material.sampleColor")}
      className="pointer-events-auto inline-flex h-7 items-center gap-1.5 rounded-full border border-ui-border-panel bg-background/82 px-2 shadow-xs backdrop-blur-md"
    >
      {swatches.map((hex, index) => {
        const active = value.toLowerCase() === hex.toLowerCase()
        return (
          <button
            key={hex}
            type="button"
            aria-label={t("settings.material.sampleColorOption", {
              index: index + 1,
            })}
            aria-pressed={active}
            className={cn(
              "size-3.5 cursor-pointer rounded-full border border-black/10 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:border-white/20",
              active &&
                "ring-2 ring-foreground ring-offset-1 ring-offset-background"
            )}
            style={{ backgroundColor: hex }}
            onClick={() => onChange(hex)}
          />
        )
      })}
    </div>
  )
}

function PlaybackToggle({
  playing,
  onToggle,
}: {
  playing: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const label = t(
    playing ? "settings.material.pausePreview" : "settings.material.playPreview"
  )
  return (
    <button
      type="button"
      className={hudIconPill}
      aria-label={label}
      aria-pressed={playing}
      title={label}
      onClick={onToggle}
    >
      {playing ? (
        <Pause weight="fill" className="size-3.5" aria-hidden="true" />
      ) : (
        <Play weight="fill" className="size-3.5" aria-hidden="true" />
      )}
    </button>
  )
}

function BurningRibbonStage() {
  return (
    <AppearancePreviewStage scene="small" isolated materialStage>
      {burningRibbons.map((sites, row) => (
        <div key={row} className="bookmark-ribbon">
          {sites.map((site, index) => (
            <PreviewTab
              key={site}
              site={site}
              size="small"
              index={index}
              texture="burning"
              dynamicEffect
            />
          ))}
        </div>
      ))}
    </AppearancePreviewStage>
  )
}

function BurningV2Stage({
  accentColor,
  material,
}: {
  accentColor: string
  material: MaterialConfigs["burning-v2"]
}) {
  const [sampleColor, setSampleColor] = useState(accentColor)
  const [playing, setPlaying] = useState(true)

  return (
    <div className="relative h-full w-full">
      <MaterialSurface
        scope="preview"
        color={sampleColor}
        textureId="settings-material-preview-burning-v2"
        material={material}
        coverage={100}
        animated={playing}
        entrance
        transparent
      />
      <div
        data-material-preview-controls
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-end gap-1.5 p-2.5 sm:px-3.5 sm:pb-3"
      >
        <PreviewColorSwatches
          accentColor={accentColor}
          value={sampleColor}
          onChange={setSampleColor}
        />
        <PlaybackToggle
          playing={playing}
          onToggle={() => setPlaying((prev) => !prev)}
        />
      </div>
    </div>
  )
}

function TopoCartographyStage({
  accentColor,
  material,
}: {
  accentColor: string
  material: MaterialConfigs["topo-contour"]
}) {
  const [sampleColor, setSampleColor] = useState("#2ea8a0")
  const [playing, setPlaying] = useState(true)

  return (
    <div className="relative h-full w-full">
      <MaterialSurface
        scope="preview"
        color={sampleColor}
        textureId="settings-material-preview-topo-contour"
        material={material}
        coverage={100}
        animated={playing}
        entrance
        transparent
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-2 z-10 h-1.5 opacity-45"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to right, currentColor 0 1px, transparent 1px 22px)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-4 left-2 z-10 w-1.5 opacity-45"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, currentColor 0 1px, transparent 1px 22px)",
        }}
      />
      <div
        data-material-preview-controls
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-end gap-1.5 p-2.5 sm:px-3.5 sm:pb-3"
      >
        <PreviewColorSwatches
          accentColor={accentColor}
          value={sampleColor}
          onChange={setSampleColor}
        />
        <PlaybackToggle
          playing={playing}
          onToggle={() => setPlaying((prev) => !prev)}
        />
      </div>
    </div>
  )
}

function SunCausticsPoolStage({
  accentColor,
  material,
}: {
  accentColor: string
  material: MaterialConfigs["sun-caustics"]
}) {
  const [sampleColor, setSampleColor] = useState("#4f7ef7")
  const [playing, setPlaying] = useState(true)

  return (
    <div className="relative h-full w-full">
      <MaterialSurface
        scope="preview"
        color={sampleColor}
        textureId="settings-material-preview-sun-caustics"
        material={material}
        coverage={100}
        animated={playing}
        entrance
        transparent
      />
      <div
        data-material-preview-controls
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-end gap-1.5 p-2.5 sm:px-3.5 sm:pb-3"
      >
        <PreviewColorSwatches
          accentColor={accentColor}
          value={sampleColor}
          onChange={setSampleColor}
        />
        <PlaybackToggle
          playing={playing}
          onToggle={() => setPlaying((prev) => !prev)}
        />
      </div>
    </div>
  )
}

function LiquidGlassBenchStage({
  color,
  material,
}: {
  color: string
  material: MaterialConfigs["liquid-glass"]
}) {
  const { t } = useTranslation()
  const stageRef = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={stageRef}
      className="relative flex h-full w-full items-center justify-center p-4 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="glass-preview-backdrop absolute inset-0"
      />
      <div className="relative z-10 flex w-full max-w-md flex-wrap items-center justify-center gap-3 sm:gap-4">
        <div className="relative isolate flex h-28 w-52 flex-col justify-between overflow-hidden rounded-(--ui-radius-panel) p-4 text-card-foreground shadow-(--ui-shadow-panel) sm:w-60">
          <MaterialSurface
            scope="preview"
            color={color}
            textureId="settings-material-preview-card"
            material={material}
            liquidGlassPointerTarget={stageRef}
          />
          <div className="relative z-10 flex items-center justify-between">
            <img
              src={previewBookmarks.home.icon}
              alt=""
              className="size-6 shrink-0"
              width={24}
              height={24}
            />
            <span className="text-xs font-medium opacity-80">
              {t("settings.effects.liquidGlass")}
            </span>
          </div>
          <div className="relative z-10 space-y-1.5">
            <div className="h-2 w-3/5 rounded-full bg-current/30" />
            <div className="h-1.5 w-4/5 rounded-full bg-current/20" />
          </div>
        </div>
        <div className="relative isolate inline-flex h-11 items-center gap-2 overflow-hidden rounded-(--ui-radius-button) px-4 text-sm font-medium text-card-foreground shadow-sm">
          <MaterialSurface
            scope="preview"
            color={color}
            textureId="settings-material-preview-control"
            material={material}
            liquidGlassPointerTarget={stageRef}
          />
          <Sparkle className="relative z-10 size-4" aria-hidden="true" />
          <span className="relative z-10">
            {t("settings.material.control")}
          </span>
        </div>
      </div>
    </div>
  )
}

function FairIsleLoomStage({
  color,
  material,
  fairIsle,
  onPan,
}: {
  color: string
  material: MaterialConfigs["fair-isle"]
  fairIsle: FairIslePreview
  onPan: (x: number, y: number) => void
}) {
  const { t } = useTranslation()
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const clearDrag = () => {
    drag.current = null
  }

  return (
    <div
      role="region"
      aria-label={t("settings.material.scrollablePreview")}
      tabIndex={0}
      className="relative h-full w-full cursor-grab touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        }
      }}
      onPointerMove={(event) => {
        const previous = drag.current
        if (!previous || previous.id !== event.pointerId) return
        onPan(event.clientX - previous.x, event.clientY - previous.y)
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        }
      }}
      onPointerUp={clearDrag}
      onPointerCancel={clearDrag}
      onLostPointerCapture={clearDrag}
    >
      <MaterialSurface
        scope="preview"
        color={color}
        textureId="settings-material-preview-fair-isle"
        material={material}
        coverage={100}
        fairIsle={fairIsle}
        transparent
      />
    </div>
  )
}

export default function MaterialStage({
  style,
  color,
  materials,
  fairIsle,
  onFairIslePan,
}: {
  style: TunableMaterialStyle
  color: string
  materials: MaterialConfigs
  fairIsle: FairIslePreview
  onFairIslePan: (x: number, y: number) => void
}) {
  const { t } = useTranslation()

  return (
    <div
      data-material-stage={style}
      role="group"
      aria-label={t("settings.material.placementPreview")}
      className="shrink-0"
    >
      {style === "burning" ? (
        <BurningRibbonStage />
      ) : (
        <AppearancePreviewFrame className="shrink-0">
          <SurfaceScope
            surface="preview"
            isolated
            data-material-preview-stage
            className="relative h-[clamp(12.5rem,30svh,16.5rem)] overflow-hidden"
          >
            {style === "burning-v2" && (
              <BurningV2Stage
                accentColor={color}
                material={materials["burning-v2"]}
              />
            )}
            {style === "topo-contour" && (
              <TopoCartographyStage
                accentColor={color}
                material={materials["topo-contour"]}
              />
            )}
            {style === "sun-caustics" && (
              <SunCausticsPoolStage
                accentColor={color}
                material={materials["sun-caustics"]}
              />
            )}
            {style === "liquid-glass" && (
              <LiquidGlassBenchStage
                color={color}
                material={materials["liquid-glass"]}
              />
            )}
            {style === "fair-isle" && (
              <FairIsleLoomStage
                color={color}
                material={materials["fair-isle"]}
                fairIsle={fairIsle}
                onPan={onFairIslePan}
              />
            )}
          </SurfaceScope>
        </AppearancePreviewFrame>
      )}
    </div>
  )
}
