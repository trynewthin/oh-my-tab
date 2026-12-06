import { CaretLeft, CaretRight, CaretUp, Sparkle } from "@phosphor-icons/react"
import { useId, useRef, type ReactNode, type RefObject } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import MaterialSurface, {
  type FairIslePreview,
} from "@/components/effects/material-surface"
import { Button } from "@/components/ui/button"
import SurfaceScope from "@/components/ui/surface-scope"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { AppearancePreviewFrame } from "@/components/settings/personalization/appearance-preview-stage"
import { settingsControlSurface } from "@/components/settings/shared/control-styles"
import {
  materialPlacements,
  materialRegistry,
  type MaterialConfigs,
  type MaterialPlacement,
} from "@/lib/material/registry"
import {
  previewChoice,
  previewChoices,
  type MaterialPreviewScene,
  type PreviewChoice,
} from "@/lib/material/preview"
import "./glass-preview-backdrop.css"

export default function MaterialPlacementPreview({
  color,
  fairIsle,
  materials,
  backgroundRef,
  cardRef,
  onPan,
  catalog,
  catalogId,
  catalogExpanded,
  onToggleCatalog,
  customizationExpanded,
  onToggleCustomization,
  scene,
  onAssign,
  onEdit,
  onReset,
}: {
  color: string
  fairIsle: FairIslePreview
  materials: MaterialConfigs
  backgroundRef: RefObject<HTMLDivElement | null>
  cardRef: RefObject<HTMLDivElement | null>
  onPan: (x: number, y: number) => void
  catalog: ReactNode
  catalogId: string
  catalogExpanded: boolean
  onToggleCatalog: () => void
  customizationExpanded: boolean
  onToggleCustomization: () => void
  scene: MaterialPreviewScene
  onAssign: (placement: MaterialPlacement, style: PreviewChoice) => void
  onEdit: (placement: MaterialPlacement) => void
  onReset: () => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const customizationId = `${id}-customization`
  const customizationLabel = t(
    customizationExpanded
      ? "settings.material.collapsePreviewCustomization"
      : "settings.material.customizePreview"
  )
  const catalogToggleLabel = t(
    catalogExpanded
      ? "settings.material.collapseCatalog"
      : "settings.material.expandCatalog"
  )
  const CatalogIcon = catalogExpanded ? CaretRight : CaretLeft
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const fairIsleBackground = previewChoice(scene, "background") === "fair-isle"
  const glassCard = scene.card === "liquid-glass"
  const glassControl = scene.control === "liquid-glass"
  const toolbarControlSurface = cn(
    settingsControlSurface,
    glassControl &&
      "relative isolate border-transparent bg-transparent hover:bg-transparent aria-expanded:bg-transparent dark:bg-transparent dark:hover:bg-transparent"
  )
  const controlGlass = glassControl && (
    <MaterialSurface
      scope="preview"
      material={materials["liquid-glass"]}
      color={color}
      textureId="settings-material-preview-toolbar"
      liquidGlassPointerTarget={controlsRef}
    />
  )
  const canPan = fairIsleBackground && !fairIsle.fit
  const clearDrag = () => {
    drag.current = null
  }
  const materialLabel = (style: PreviewChoice) =>
    t(
      style === "glass-backdrop"
        ? "settings.material.glassPreviewBackdrop"
        : materialRegistry[style].labelKey
    )

  const material = (placement: MaterialPlacement, coverage: number) => {
    const value = previewChoice(scene, placement)
    if (value === "none") return null
    if (value === "glass-backdrop") {
      return (
        <div
          aria-hidden="true"
          className="glass-preview-backdrop absolute inset-0"
        />
      )
    }
    return (
      <MaterialSurface
        scope="preview"
        key={value}
        color={color}
        textureId={`settings-material-preview-${placement}`}
        material={materials[value]}
        coverage={coverage}
        animated
        fairIsle={
          placement === "background"
            ? fairIsle
            : { ...fairIsle, offset: undefined }
        }
        liquidGlassPointerTarget={backgroundRef}
        entrance
        transparent
      />
    )
  }

  return (
    <div
      data-material-placement-preview
      role="group"
      aria-label={t("settings.material.placementPreview")}
      className="shrink-0"
    >
      <div
        className={cn(
          "grid gap-2 sm:gap-3",
          catalogExpanded &&
            "grid-cols-[minmax(0,1fr)_clamp(4.75rem,23%,8.5rem)]"
        )}
      >
        <AppearancePreviewFrame className="grid min-h-[clamp(7.5rem,30svh,18rem)]">
          {/* 舞台本身隔离设置窗材质，场景和工具栏保持同级。 */}
          <SurfaceScope
            surface="preview"
            isolated
            data-material-preview-stage
            className="relative grid grid-cols-1 grid-rows-[minmax(5rem,1fr)_auto]"
          >
            <div
              ref={backgroundRef}
              role="region"
              aria-label={t("settings.material.scrollablePreview")}
              tabIndex={0}
              className={cn(
                "absolute inset-0 z-0 overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                canPan && "cursor-grab touch-pan-y active:cursor-grabbing"
              )}
              onPointerDown={(event) => {
                if (!canPan || event.button !== 0 || !event.isPrimary) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                }
              }}
              onPointerMove={(event) => {
                const previous = drag.current
                if (!previous || previous.id !== event.pointerId || !canPan)
                  return
                onPan(event.clientX - previous.x, event.clientY - previous.y)
                drag.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                }
              }}
              onLostPointerCapture={clearDrag}
            >
              <div
                className={cn(
                  "relative",
                  fairIsleBackground && fairIsle.fit
                    ? "h-full"
                    : "h-[calc(100%_+_7rem)]"
                )}
              >
                {material(
                  "background",
                  previewChoice(scene, "background") === "star-trails" ? 90 : 85
                )}
              </div>
            </div>
            <div
              aria-hidden="true"
              inert
              className="pointer-events-none relative z-10 grid min-h-0 place-items-center p-3 sm:px-5"
            >
              <div
                ref={cardRef}
                className={cn(
                  "relative isolate flex h-3/4 max-h-36 w-full max-w-sm items-center justify-between gap-3 rounded-(--ui-radius-panel) border px-4 text-card-foreground shadow-(--ui-shadow-panel) sm:px-(--ui-padding-window)",
                  glassCard
                    ? "border-transparent"
                    : "border-ui-border-panel bg-card"
                )}
              >
                {material("card", 100)}
                <div className="relative min-w-0 flex-1 space-y-2.5">
                  <div className="h-2 w-3/5 max-w-24 rounded-full bg-current/20" />
                  <div className="h-1.5 w-4/5 max-w-32 rounded-full bg-current/15" />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className={cn(
                    "relative isolate",
                    glassControl
                      ? "border-transparent bg-transparent text-inherit dark:bg-transparent"
                      : "bg-background dark:bg-background"
                  )}
                >
                  {material("control", 100)}
                  <Sparkle className="relative" data-icon="inline-start" />
                  <span className="relative">
                    {t("settings.material.control")}
                  </span>
                </Button>
              </div>
            </div>
            <div
              ref={controlsRef}
              data-material-preview-controls
              className="pointer-events-none relative z-20 flex items-end gap-1.5 p-2 pt-0 sm:gap-2 sm:px-3 sm:pb-3"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-end gap-1.5 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size={customizationExpanded ? "icon" : "default"}
                  className={cn("pointer-events-auto", toolbarControlSurface)}
                  aria-expanded={customizationExpanded}
                  aria-controls={customizationId}
                  aria-label={customizationLabel}
                  title={customizationLabel}
                  onClick={onToggleCustomization}
                >
                  {controlGlass}
                  {customizationExpanded ? (
                    <CaretUp aria-hidden="true" className="relative" />
                  ) : (
                    <span className="relative">{customizationLabel}</span>
                  )}
                </Button>
                <div
                  id={customizationId}
                  hidden={!customizationExpanded}
                  className={customizationExpanded ? "contents" : undefined}
                >
                  {customizationExpanded && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        className={cn(
                          "pointer-events-auto",
                          toolbarControlSurface
                        )}
                        aria-label={t("settings.material.resetPreview")}
                        onClick={onReset}
                      >
                        {controlGlass}
                        <span className="relative">
                          {t("settings.material.reset")}
                        </span>
                      </Button>
                      <dl className="flex min-w-0 grow basis-[min(100%,16rem)] flex-wrap gap-1.5">
                        {materialPlacements.map((placement) => {
                          const value = previewChoice(scene, placement)
                          const name = materialLabel(value)
                          const label = t(`settings.material.${placement}`)
                          const valueId = `${id}-${placement}`
                          return (
                            <div
                              key={placement}
                              className={cn(
                                "pointer-events-auto relative isolate flex h-8 max-w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-(--ui-radius-button) border px-2.5 text-xs",
                                toolbarControlSurface
                              )}
                              data-material-placement={placement}
                              data-settings-material-control
                            >
                              {controlGlass}
                              <dt className="relative shrink-0 text-muted-foreground">
                                {label}
                              </dt>
                              <dd className="relative flex min-w-0 items-center gap-1">
                                <button
                                  type="button"
                                  id={valueId}
                                  className="min-w-0 cursor-pointer truncate rounded-sm text-left font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                  title={name}
                                  onClick={() => onEdit(placement)}
                                >
                                  {name}
                                </button>
                                <Select
                                  value={value}
                                  onValueChange={(style) => {
                                    if (style !== null)
                                      onAssign(placement, style)
                                  }}
                                >
                                  <SelectTrigger
                                    size="sm"
                                    aria-label={t(
                                      "settings.material.selectPlacement",
                                      {
                                        placement: label,
                                      }
                                    )}
                                    aria-describedby={valueId}
                                    className="-mr-1 size-6 shrink-0 cursor-pointer justify-center border-0 bg-transparent p-0 focus-visible:ring-2 focus-visible:ring-ring data-[size=sm]:h-6 [&_svg]:size-3"
                                  />
                                  <SelectContent
                                    align="end"
                                    alignItemWithTrigger={false}
                                    className="w-max"
                                  >
                                    {previewChoices(placement).map((style) => (
                                      <SelectItem key={style} value={style}>
                                        {materialLabel(style)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </dd>
                            </div>
                          )
                        })}
                      </dl>
                    </>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className={cn(
                  "pointer-events-auto ml-auto",
                  toolbarControlSurface
                )}
                aria-expanded={catalogExpanded}
                aria-controls={catalogId}
                aria-label={catalogToggleLabel}
                title={catalogToggleLabel}
                onClick={onToggleCatalog}
              >
                {controlGlass}
                <CatalogIcon aria-hidden="true" className="relative" />
              </Button>
            </div>
          </SurfaceScope>
        </AppearancePreviewFrame>
        <div
          id={catalogId}
          hidden={!catalogExpanded}
          className="relative min-w-0"
        >
          {catalogExpanded && <div className="absolute inset-0">{catalog}</div>}
        </div>
      </div>
    </div>
  )
}
