import { ArrowClockwise } from "@phosphor-icons/react"
import { useId, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import BurningV2Surface from "@/components/effects/burning-v2-surface"
import AppearanceTabs from "@/components/settings/personalization/appearance-tabs"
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
  applyBurningV2Preset,
  burningV2ColorModes,
  burningV2Finishes,
  burningV2Presets,
  burningV2Ranges,
  DEFAULT_BURNING_V2,
  type BurningV2Settings,
} from "@/lib/material/burning-v2"
import { cn } from "@/lib/utils"
import MaterialCustomSection from "./material-custom-section"

const rangeKeys = Object.keys(
  burningV2Ranges
) as (keyof typeof burningV2Ranges)[]

function formatRange(key: keyof typeof burningV2Ranges, value: number) {
  if (key === "cellSize") return `${value}px`
  if (key === "speed") return `${value.toFixed(1)}×`
  return `${value}%`
}

export default function BurningV2SettingsFields({
  value,
  color,
  onChange,
  onReset,
  resetDisabled,
  renderSection,
}: {
  value: BurningV2Settings
  color: string
  onChange: (value: BurningV2Settings) => void
  onReset?: () => void
  resetDisabled?: boolean
  renderSection: (actions: ReactNode, fields: ReactNode) => ReactNode
}) {
  const { t } = useTranslation()
  const id = useId()
  const translate = (key: string) => t(`settings.material.burningV2.${key}`)
  const resetLabel = translate("reset")
  const changeStyle = (patch: Partial<BurningV2Settings>) =>
    onChange({ ...value, ...patch, preset: "custom" })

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
          onClick={onReset ?? (() => onChange(DEFAULT_BURNING_V2))}
        >
          <ArrowClockwise aria-hidden="true" />
          <span className="max-md:sr-only">{resetLabel}</span>
        </Button>,
        <>
          <div
            role="group"
            aria-label={translate("preset")}
            className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          >
            {burningV2Presets.map((preset) => {
              const active = value.preset === preset
              const previewParams = applyBurningV2Preset(value, preset)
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
                    <BurningV2Surface
                      color={color}
                      textureId={`burning-v2-preset-${preset}`}
                      params={previewParams}
                      coverage={100}
                      thumbnail
                      transparent
                    />
                  </SurfaceScope>
                  <span className="truncate border-t border-ui-border-panel px-2 py-1.5 text-xs font-medium text-card-foreground">
                    {translate(`presets.${preset}`)}
                  </span>
                </button>
              )
            })}
          </div>
          <SettingItem
            label={translate("colorMode")}
            htmlFor={`${id}-colorMode`}
          >
            <Select
              value={value.colorMode}
              onValueChange={(colorMode) => {
                if (colorMode !== null) changeStyle({ colorMode })
              }}
            >
              <SelectTrigger id={`${id}-colorMode`} className="w-full min-w-0">
                <SelectValue>
                  {translate(`colorModes.${value.colorMode}`)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {burningV2ColorModes.map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {translate(`colorModes.${mode}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingItem>
        </>
      )}

      <MaterialCustomSection customized={value.preset === "custom"}>
        <AppearanceTabs
          label={translate("finish")}
          options={burningV2Finishes}
          value={value.finish}
          onChange={(finish) => changeStyle({ finish })}
          getOptionLabel={(finish) => translate(`finishes.${finish}`)}
        />
        {rangeKeys.map((key) => {
          const label = translate(key)
          const rangeId = `${id}-${key}`
          return (
            <SettingItem key={key} label={label} htmlFor={rangeId}>
              <SettingRange
                id={rangeId}
                label={label}
                {...burningV2Ranges[key]}
                value={value[key]}
                accentColor={color}
                editable={false}
                formatValue={(next) => formatRange(key, next)}
                onChange={(next) => changeStyle({ [key]: next })}
              />
            </SettingItem>
          )
        })}
      </MaterialCustomSection>
    </>
  )
}
