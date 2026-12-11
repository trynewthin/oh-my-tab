import { ArrowClockwise } from "@phosphor-icons/react"
import { useId, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  surfaceColorModes,
  type SurfaceColorMode,
} from "@/lib/material/surface-math"
import SettingItem from "@/components/settings/shared/setting-item"
import SettingRange from "@/components/settings/shared/setting-range"

export type CanvasMaterialFieldsProps<Settings> = {
  value: Settings
  color: string
  onChange: (settings: Settings) => void
  onReset?: () => void
  resetDisabled?: boolean
  renderSection: (actions: ReactNode, fields: ReactNode) => ReactNode
  children?: ReactNode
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
  children,
  material,
  presets,
  ranges,
  defaults,
  applyPreset,
  matchPreset,
  extraFields,
}: CanvasMaterialFieldsProps<Settings> & {
  material: "topoContour" | "sunCaustics"
  presets: readonly Settings["preset"][]
  ranges: Record<Range, { min: number; max: number; step: number }>
  defaults: Settings
  applyPreset: (value: Settings, preset: Settings["preset"]) => Settings
  matchPreset: (value: Settings) => Settings["preset"]
  extraFields?: (change: (patch: Partial<Settings>) => void) => ReactNode
}) {
  const { t } = useTranslation()
  const id = useId()
  const translate = (key: string) => t(`settings.material.${material}.${key}`)
  const resetLabel = translate("reset")
  const change = (patch: Partial<Settings>) => {
    const next = { ...value, ...patch }
    onChange({ ...next, preset: matchPreset(next) })
  }

  return renderSection(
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
      <SettingItem label={translate("preset")} htmlFor={`${id}-preset`}>
        <Select<Settings["preset"]>
          value={value.preset}
          onValueChange={(preset) => {
            if (preset !== null) onChange(applyPreset(value, preset))
          }}
        >
          <SelectTrigger id={`${id}-preset`} className="w-full min-w-0">
            <SelectValue>{translate(`presets.${value.preset}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {presets.map((preset) => (
              <SelectItem key={preset} value={preset}>
                {translate(`presets.${preset}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingItem>
      <SettingItem label={translate("colorMode")} htmlFor={`${id}-colorMode`}>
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
      {extraFields?.(change)}
      {(Object.keys(ranges) as Range[]).map((key) => {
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
      })}
      {children}
    </>
  )
}
