import { useId, useMemo, useRef, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Switch } from "@/components/ui/switch"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import MaterialCarousel, {
  type MaterialCarouselHandle,
} from "@/components/settings/personalization/material-carousel"
import MaterialPlacementPreview from "@/components/settings/personalization/material-placement-preview"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { resolveMaterials } from "@/lib/material/config"
import {
  materialPlacements,
  materialRegistry,
  type MaterialConfig,
  type MaterialPlacement,
  type MaterialStyle,
} from "@/lib/material/registry"
import {
  applyPreviewChoice,
  materialPreviewPresets,
  previewChoice,
  type MaterialPreviewScene,
} from "@/lib/material/preview"
import MaterialParameterFields from "./material-parameter-fields"
import { cn } from "@/lib/utils"
import { useMaterialPreview } from "./material-preview-context"
import SettingItem from "../shared/setting-item"
import SettingSection from "../shared/setting-section"
import { settingsControlSurface } from "../shared/control-styles"
import { createFairIsleTexture } from "@/lib/material/fair-isle"

export default function MaterialPane() {
  const { t } = useTranslation()
  const id = useId()
  const materialPreview = useMaterialPreview()
  const selected = materialPreview.value
  const selectedOption = materialRegistry[selected]
  const [customizationExpanded, setCustomizationExpanded] = useState(false)
  const [customPreview, setCustomPreview] = useState<{
    preset: MaterialStyle
    scene: MaterialPreviewScene
  } | null>(null)
  const previewPreset = customPreview?.preset ?? selected
  const presetScene = materialPreviewPresets[previewPreset]
  const scene = customPreview?.scene ?? presetScene
  const [catalogExpanded, setCatalogExpanded] = useState(true)
  const catalogId = `${id}-catalog`
  const defaults = useMaterialDefaults()
  const fairIsleSettings = defaults.fairIsle
  const setMaterialPreference = useHomeSettingsStore(
    (state) => state.setMaterialPreference
  )
  const backgroundPreview = useRef<HTMLDivElement>(null)
  const cardPreview = useRef<HTMLDivElement>(null)
  const configurationRef = useRef<HTMLDivElement>(null)
  const [configurationScrolled, setConfigurationScrolled] = useState(false)
  const carouselRef = useRef<MaterialCarouselHandle>(null)
  const [previewOptions, setPreviewOptions] = useState({
    guides: false,
    fit: false,
  })
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const { seed, motifs, colors, bands, symmetry, mode } = fairIsleSettings
  const fairIsleTexture = useMemo(
    () =>
      createFairIsleTexture({ seed, motifs, colors, bands, symmetry, mode }),
    [seed, motifs, colors, bands, symmetry, mode]
  )
  const fairIsle = { texture: fairIsleTexture }
  const [lastPlacement, setLastPlacement] = useState<MaterialPlacement | null>(
    null
  )
  const activePlacement =
    lastPlacement && previewChoice(scene, lastPlacement) === selected
      ? lastPlacement
      : (materialPlacements.find(
          (placement) => previewChoice(scene, placement) === selected
        ) ?? null)
  const entrance = useHomeSettingsStore((state) => state.transitionsEnabled)
  const setEntrance = useHomeSettingsStore(
    (state) => state.setTransitionsEnabled
  )
  const color = useHomeSettingsStore((state) => state.color)
  const target = {
    scope: "preview",
    placement: activePlacement ?? "background",
  } as const
  const materials = resolveMaterials(target, defaults, {
    "star-trails": materialPreview.starTrails,
  })

  const changeMaterialParameters = (config: MaterialConfig) => {
    if (config.id === "none") return
    if (config.id === "star-trails") {
      materialPreview.setStarTrails(config.params)
      return
    }
    if (
      config.id === "fair-isle" &&
      (config.params.seed !== fairIsleSettings.seed ||
        config.params.motifs !== fairIsleSettings.motifs ||
        config.params.bands !== fairIsleSettings.bands ||
        config.params.symmetry !== fairIsleSettings.symmetry)
    )
      setOffset({ x: 0, y: 0 })
    setMaterialPreference(config)
  }

  const clearPreviewAdjustments = () => {
    setLastPlacement(null)
    setPreviewOptions({ guides: false, fit: false })
    setOffset({ x: 0, y: 0 })
  }

  const editMaterial = (style: MaterialStyle) => {
    materialPreview.setValue(style)
    configurationRef.current?.scrollTo({ top: 0 })
  }

  const renderSection = (actions?: ReactNode, fields?: ReactNode) => (
    <SettingSection
      id={`${id}-configuration`}
      title={t(selectedOption.labelKey)}
      actions={actions}
    >
      {fields}
    </SettingSection>
  )

  return (
    <div className="relative isolate flex h-full min-h-0 min-w-0 flex-col gap-3">
      <MaterialPlacementPreview
        color={color}
        fairIsle={{ ...fairIsle, ...previewOptions, offset }}
        materials={materials}
        backgroundRef={backgroundPreview}
        cardRef={cardPreview}
        onPan={(x, y) =>
          setOffset((previous) => ({ x: previous.x + x, y: previous.y + y }))
        }
        catalog={
          <MaterialCarousel
            ref={carouselRef}
            value={selected}
            onChange={(style) => {
              if (style !== previewPreset) {
                setCustomPreview(
                  customizationExpanded
                    ? {
                        preset: style,
                        scene: materialPreviewPresets[style],
                      }
                    : null
                )
                clearPreviewAdjustments()
              }
              editMaterial(style)
            }}
            color={color}
            materials={materials}
            fairIsle={fairIsle}
            configurationId={`${id}-configuration`}
          />
        }
        catalogId={catalogId}
        catalogExpanded={catalogExpanded}
        onToggleCatalog={() => setCatalogExpanded((expanded) => !expanded)}
        customizationExpanded={customizationExpanded}
        onToggleCustomization={() => {
          if (!customizationExpanded && !customPreview) {
            setCustomPreview({
              preset: previewPreset,
              scene: presetScene,
            })
          }
          setCustomizationExpanded(!customizationExpanded)
        }}
        scene={scene}
        onAssign={(placement, style) => {
          setCustomPreview(
            (current) =>
              current && {
                ...current,
                scene: applyPreviewChoice(current.scene, placement, style),
              }
          )
        }}
        onEdit={(placement) => {
          const assignment = previewChoice(scene, placement)
          const style =
            assignment === "glass-backdrop" ? "liquid-glass" : assignment
          setLastPlacement(placement)
          editMaterial(style)
          carouselRef.current?.scrollToStyle(style)
        }}
        onReset={() => {
          setCustomPreview({
            preset: previewPreset,
            scene: presetScene,
          })
          clearPreviewAdjustments()
          editMaterial(previewPreset)
          carouselRef.current?.scrollToStyle(previewPreset)
        }}
      />
      <div
        ref={configurationRef}
        role="region"
        aria-label={t("settings.material.configuration")}
        hidden={selected === "none"}
        tabIndex={0}
        onScroll={(event) =>
          setConfigurationScrolled(event.currentTarget.scrollTop > 0)
        }
        className={cn(
          "-mr-4 min-h-0 flex-1 scroll-pt-3 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain pr-4 pb-5 outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset sm:-mr-(--ui-padding-window) sm:pr-(--ui-padding-window)",
          configurationScrolled &&
            "[mask-image:linear-gradient(to_bottom,transparent,black_0.75rem)]"
        )}
      >
        <MaterialParameterFields
          material={materials[selected]}
          target={target}
          color={color}
          renderSection={renderSection}
          onChange={changeMaterialParameters}
          fairIsle={{
            texture: fairIsleTexture,
            preview: previewOptions,
            setPreview: (next) => {
              if (next.fit !== previewOptions.fit) setOffset({ x: 0, y: 0 })
              setPreviewOptions(next)
            },
            getPreviewFrame: () => {
              const useCard = activePlacement === "card"
              const frame = useCard
                ? cardPreview.current
                : backgroundPreview.current
              return {
                width: frame?.clientWidth || 640,
                height: frame?.clientHeight || 360,
                offset: useCard
                  ? { x: 0, y: 0 }
                  : { x: offset.x, y: offset.y - (frame?.scrollTop ?? 0) },
                fit: previewOptions.fit,
              }
            },
          }}
        >
          <SettingItem label={t("settings.material.transition")}>
            <Switch
              aria-label={t("settings.material.transition")}
              checked={entrance}
              className={`justify-self-end ${settingsControlSurface} focus-visible:border-ring`}
              style={{ backgroundColor: entrance ? color : undefined }}
              onCheckedChange={setEntrance}
            />
          </SettingItem>
        </MaterialParameterFields>
      </div>
    </div>
  )
}
