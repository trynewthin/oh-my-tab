import { ArrowClockwise } from "@phosphor-icons/react"
import { useId, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import SettingItem from "@/components/settings/shared/setting-item"
import SettingRange from "@/components/settings/shared/setting-range"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import SurfaceScope from "@/components/ui/surface-scope"
import {
  surfaceColorModes,
  type SurfaceColorMode,
} from "@/lib/material/surface-math"
import { cn } from "@/lib/utils"
import MaterialCustomSection from "./material-custom-section"

export type CanvasMaterialFieldsProps<Settings> = {
  value: Settings
  color: string
  onChange: (settings: Settings) => void
  onReset?: () => void
  resetDisabled?: boolean
  renderSection: (actions: ReactNode, fields: ReactNode) => ReactNode
}

export default function CanvasMaterialSettings<
  Settings extends { preset: string; colorMode: SurfaceColorMode },
  Range extends keyof Settings & string,
>({
  value,
  color,
  onChange,
  onReset,
  resetDisabled,
  renderSection,
  material,
  presets,
  ranges,
  primaryRanges = [],
  defaults,
  applyPreset,
  matchPreset,
  extraFields,
  renderPresetThumbnail,
}: CanvasMaterialFieldsProps<Settings> & {
  material: "topoContour" | "sunCaustics"
  presets: readonly Settings["preset"][]
  ranges: Record<Range, { min: number; max: number; step: number }>
  primaryRanges?: readonly Range[]
  defaults: Settings
  applyPreset: (value: Settings, preset: Settings["preset"]) => Settings
  matchPreset: (value: Settings) => Settings["preset"]
  extraFields?: (change: (patch: Partial<Settings>) => void) => ReactNode
  renderPresetThumbnail: (
    preset: Settings["preset"],
    params: Settings
  ) => ReactNode
}) {
  const { t } = useTranslation()
  const id = useId()
  const translate = (key: string) => t(`settings.material.${material}.${key}`)
  const resetLabel = translate("reset")
  const change = (patch: Partial<Settings>) => {
    const next = { ...value, ...patch }
    onChange({ ...next, preset: matchPreset(next) })
  }

  const presetCards = presets.filter((preset) => preset !== "custom")
  const allRangeKeys = Object.keys(ranges) as Range[]
  const customRanges = allRangeKeys.filter(
    (key) => !primaryRanges.includes(key)
  )

  const renderRange = (key: Range) => {
    const label = translate(key)
    const rangeId = `${id}-${key}`
    return (
      <SettingItem key={key} label={label} htmlFor={rangeId}>
        <SettingRange
          id={rangeId}
          label={label}
          {...ranges[key]}
          value={Number(value[key])}
          accentColor={color}
          editable={false}
          formatValue={(next) =>
            key === "density"
              ? String(next)
              : key === "dispersion"
                ? `${Math.round(next * 100)}%`
                : `${next}×`
          }
          onChange={(next) => change({ ...value, [key]: next })}
        />
      </SettingItem>
    )
  }

  return (
    <>
      {renderSection(
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 max-md:w-8 max-md:px-0"
          title={resetLabel}
          disabled={resetDisabled}
          onClick={onReset ?? (() => onChange(defaults))}
        >
          <ArrowClockwise aria-hidden="true" />
          <span className="max-md:sr-only">{resetLabel}</span>
        </Button>,
        <>
          <div
            role="group"
            aria-label={translate("preset")}
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {presetCards.map((preset) => {
              const active = value.preset === preset
              const previewParams = applyPreset(value, preset)
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange(previewParams)}
                  className={cn(
                    "group flex cursor-pointer flex-col overflow-hidden rounded-(--ui-radius-control) border bg-card text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    active
                      ? "border-primary ring-1 ring-primary"
                      : "border-ui-border-panel hover:border-foreground/25"
                  )}
                >
                  <SurfaceScope
                    surface="preview"
                    isolated
                    className="relative h-10 w-full overflow-hidden"
                  >
                    {renderPresetThumbnail(preset, previewParams)}
                  </SurfaceScope>
                  <span className="truncate border-t border-ui-border-panel px-2 py-1.5 text-xs font-medium text-card-foreground">
                    {translate(`presets.${preset}`)}
                  </span>
                </button>
              )
            })}
          </div>
          {extraFields?.(change)}
          <SettingItem
            label={translate("colorMode")}
            htmlFor={`${id}-colorMode`}
          >
            <Select
              value={value.colorMode}
              onValueChange={(colorMode) => {
                if (colorMode !== null) change({ ...value, colorMode })
              }}
            >
              <SelectTrigger id={`${id}-colorMode`} className="w-full min-w-0">
                <SelectValue>
                  {translate(`colorModes.${value.colorMode}`)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {surfaceColorModes.map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {translate(`colorModes.${mode}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingItem>
          {primaryRanges.map(renderRange)}
        </>
      )}

      <MaterialCustomSection customized={value.preset === "custom"}>
        {customRanges.map(renderRange)}
      </MaterialCustomSection>
    </>
  )
}
