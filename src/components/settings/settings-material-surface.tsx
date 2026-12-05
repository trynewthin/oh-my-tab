import { useCallback, useRef } from "react"
import MaterialSurface from "@/components/effects/material-surface"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { resolveMaterials } from "@/lib/material/config"
import type { MaterialStyle } from "@/lib/material/registry"
import {
  defaultSettingsPanelOpacity,
  resolveSettingsBackgroundMask,
  settingsPanelMaterial,
  settingsMaterialTargets,
  type SettingsBackgroundMask,
  type SettingsMaterialParameters,
} from "@/lib/ui-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

export default function SettingsMaterialSurface({
  material,
  placement,
  backgroundMask,
  parameters,
  panelOpacity = defaultSettingsPanelOpacity,
  panelBlur = 0,
}: {
  material: MaterialStyle | typeof settingsPanelMaterial
  placement: "background" | "sidebar"
  backgroundMask?: SettingsBackgroundMask
  parameters?: SettingsMaterialParameters
  panelOpacity?: number
  panelBlur?: number
}) {
  const color = useHomeSettingsStore((state) => state.color)
  const defaults = useMaterialDefaults()
  const pointerTarget = useRef<HTMLElement | null>(null)
  const attachPointerTarget = useCallback((node: HTMLDivElement | null) => {
    pointerTarget.current = node?.parentElement ?? null
  }, [])
  const mask =
    placement === "background" && material !== settingsPanelMaterial
      ? resolveSettingsBackgroundMask(material, backgroundMask)
      : null
  const blur = mask?.blur ? `blur(${mask.blur}px)` : undefined

  if (material === settingsPanelMaterial) {
    const panelFilter = panelBlur > 0 ? `blur(${panelBlur}px)` : undefined
    return (
      <div
        aria-hidden="true"
        data-settings-material-surface={placement}
        data-material={material}
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          backgroundColor: `color-mix(in oklab, var(--muted) ${panelOpacity}%, transparent)`,
          backdropFilter: panelFilter,
          WebkitBackdropFilter: panelFilter,
        }}
      />
    )
  }

  const config = resolveMaterials(
    settingsMaterialTargets[placement],
    defaults,
    parameters
  )[material]
  const animated =
    (material === "burning" || material === "particles") &&
    Boolean(parameters?.[material])

  return (
    <div
      ref={material === "liquid-glass" ? attachPointerTarget : undefined}
      aria-hidden="true"
      data-settings-material-surface={placement}
      data-material={material}
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <MaterialSurface
        color={color}
        textureId={`settings-${placement}`}
        material={config}
        coverage={100}
        animated={animated}
        liquidGlassPointerTarget={pointerTarget}
        transparent
      />
      {mask && (mask.strength > 0 || mask.blur > 0) && (
        <div
          data-settings-background-mask
          className="absolute inset-0"
          style={{
            backgroundColor: `color-mix(in oklab, var(--popover) ${mask.strength}%, transparent)`,
            backdropFilter: blur,
            WebkitBackdropFilter: blur,
          }}
        />
      )}
      {placement === "sidebar" && material === "fair-isle" && (
        <div className="absolute inset-0 bg-popover/60" />
      )}
    </div>
  )
}
