import { Check, Prohibit } from "@phosphor-icons/react"
import { useRef, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"
import { controlMaterialImage } from "@/components/effects/control-material-image"
import MaterialSurface from "@/components/effects/material-surface"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { resolveMaterials } from "@/lib/material/config"
import type { MaterialStyle } from "@/lib/material/registry"
import {
  defaultSettingsPanelOpacity,
  settingsPanelMaterial,
  settingsMaterialTargets,
  type SettingsAppearance,
  type SettingsMaterialSlot,
} from "@/lib/ui-appearance"
import { cn } from "@/lib/utils"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import "./glass-preview-backdrop.css"

export type SettingsMaterialSwatchOption = {
  value: MaterialStyle | typeof settingsPanelMaterial
  label: string
}

export function SettingsMaterialSwatchGrid({
  slot,
  label,
  value,
  items,
  appearance,
  onChange,
}: {
  slot: SettingsMaterialSlot
  label: string
  value: MaterialStyle | typeof settingsPanelMaterial
  items: readonly SettingsMaterialSwatchOption[]
  appearance?: SettingsAppearance
  onChange: (value: MaterialStyle | typeof settingsPanelMaterial) => void
}) {
  const { t } = useTranslation()
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const color = useHomeSettingsStore((state) => state.color)
  const defaults = useMaterialDefaults()
  const slotParams = appearance?.materialParameters?.[slot]
  const configs = resolveMaterials(
    settingsMaterialTargets[slot],
    defaults,
    slotParams
  )
  const panelOpacity = appearance?.panelOpacity ?? defaultSettingsPanelOpacity
  const panelBlur = appearance?.panelBlur ?? 0
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.value === value)
  )

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % items.length
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + items.length) % items.length
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = items.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    onChange(items[nextIndex].value)
    buttonRefs.current[nextIndex]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "grid gap-2",
        slot === "background"
          ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-5"
          : "grid-cols-2 sm:grid-cols-4"
      )}
    >
      {items.map((item, index) => {
        const selected = item.value === value
        const controlImage =
          slot === "control" &&
          item.value !== "none" &&
          item.value !== settingsPanelMaterial
            ? controlMaterialImage(configs[item.value], color)
            : undefined

        return (
          <button
            key={item.value}
            ref={(node) => {
              buttonRefs.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === selectedIndex ? 0 : -1}
            className={cn(
              "group relative isolate flex h-20 w-full cursor-pointer items-end overflow-hidden rounded-(--ui-radius-control) border bg-muted/65 text-left transition-[border-color,box-shadow,transform] outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.985]",
              selected
                ? "border-primary ring-1 ring-primary ring-inset"
                : "border-ui-border-panel"
            )}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {item.value === "none" ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bottom-6.5 grid place-items-center bg-muted/45 text-muted-foreground/65"
              >
                <Prohibit className="size-5" />
              </div>
            ) : item.value === settingsPanelMaterial ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bottom-6.5 overflow-hidden bg-[radial-gradient(circle_at_24%_22%,color-mix(in_oklab,var(--primary)_22%,transparent),transparent_62%),radial-gradient(circle_at_82%_76%,color-mix(in_oklab,var(--foreground)_12%,transparent),transparent_58%)] p-2.5"
              >
                <div
                  className="flex h-full w-full flex-col justify-center gap-1.5 rounded-(--ui-radius-control) border border-ui-border-panel px-2.5 shadow-(--ui-shadow-control)"
                  style={{
                    backgroundColor: `color-mix(in oklab, var(--muted) ${panelOpacity}%, transparent)`,
                    backdropFilter:
                      panelBlur > 0 ? `blur(${panelBlur}px)` : undefined,
                    WebkitBackdropFilter:
                      panelBlur > 0 ? `blur(${panelBlur}px)` : undefined,
                  }}
                >
                  <span className="h-1.5 w-3/4 rounded-full bg-foreground/25" />
                  <span className="h-1.5 w-1/2 rounded-full bg-foreground/15" />
                </div>
              </div>
            ) : slot === "control" ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bottom-6.5 grid place-items-center overflow-hidden bg-popover/60"
              >
                {item.value === "liquid-glass" && (
                  <div className="glass-preview-backdrop absolute inset-0 opacity-60" />
                )}
                <span
                  className="relative rounded-(--ui-radius-button) border border-ui-border-field bg-muted px-3 py-1 text-[11px] font-medium text-foreground shadow-(--ui-shadow-control)"
                  style={{ backgroundImage: controlImage ?? "none" }}
                >
                  {t("settings.uiAppearance.control")}
                </span>
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden [clip-path:inset(0_round_max(0px,calc(var(--ui-radius-control)_-_1px)))]"
              >
                {item.value === "liquid-glass" ? (
                  <>
                    <div className="glass-preview-backdrop absolute inset-0" />
                    <div className="absolute inset-x-[16%] top-2 bottom-8 rounded-(--ui-radius-control)">
                      <MaterialSurface
                        color={color}
                        textureId={`settings-material-swatch-${slot}-liquid-glass`}
                        material={configs["liquid-glass"]}
                        liquidGlassSample
                        transparent
                      />
                    </div>
                  </>
                ) : (
                  <MaterialSurface
                    color={color}
                    textureId={`settings-material-swatch-${slot}-${item.value}`}
                    material={configs[item.value]}
                    coverage={100}
                    thumbnail
                    transparent
                  />
                )}
              </div>
            )}
            <span className="relative z-10 flex h-6.5 w-full items-center justify-between gap-1.5 border-t border-border/50 bg-background/85 px-2.5 text-xs font-medium text-foreground backdrop-blur-md">
              <span className="truncate" title={item.label}>
                {item.label}
              </span>
              {selected && (
                <Check
                  aria-hidden="true"
                  weight="bold"
                  className="size-3.5 shrink-0 text-primary"
                />
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
