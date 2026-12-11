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
  applyBurningV2Preset,
  burningV2ColorModes,
  burningV2Directions,
  burningV2Finishes,
  burningV2Presets,
  burningV2Ranges,
  DEFAULT_BURNING_V2,
  type BurningV2Settings,
} from "@/lib/material/burning-v2"
import AppearanceTabs from "@/components/settings/personalization/appearance-tabs"
import SettingItem from "@/components/settings/shared/setting-item"
import SettingRange from "@/components/settings/shared/setting-range"

const presetOptions = [...burningV2Presets, "custom"] as const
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
  children,
}: {
  value: BurningV2Settings
  color: string
  onChange: (value: BurningV2Settings) => void
  onReset?: () => void
  resetDisabled?: boolean
  renderSection: (actions: ReactNode, fields: ReactNode) => ReactNode
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const id = useId()
  const translate = (key: string) => t(`settings.material.burningV2.${key}`)
  const resetLabel = translate("reset")
  const changeStyle = (patch: Partial<BurningV2Settings>) =>
    onChange({ ...value, ...patch, preset: "custom" })

  return renderSection(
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
      <SettingItem label={translate("preset")} htmlFor={`${id}-preset`}>
        <Select
          value={value.preset}
          onValueChange={(preset) => {
            if (preset !== null) onChange(applyBurningV2Preset(value, preset))
          }}
        >
          <SelectTrigger id={`${id}-preset`} className="w-full min-w-0">
            <SelectValue>{translate(`presets.${value.preset}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {presetOptions.map((preset) => (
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
      <AppearanceTabs
        label={translate("finish")}
        options={burningV2Finishes}
        value={value.finish}
        onChange={(finish) => changeStyle({ finish })}
        getOptionLabel={(finish) => translate(`finishes.${finish}`)}
      />
      <AppearanceTabs
        label={translate("direction")}
        options={burningV2Directions}
        value={value.direction}
        onChange={(direction) => onChange({ ...value, direction })}
        getOptionLabel={(direction) => translate(`directions.${direction}`)}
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
      {children}
    </>
  )
}
