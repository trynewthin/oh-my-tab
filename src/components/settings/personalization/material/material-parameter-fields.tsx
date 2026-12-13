import { ArrowClockwise } from "@phosphor-icons/react"
import { useId, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  editableGlassFields,
  materialRegistry,
  type MaterialConfig,
  type MaterialTarget,
} from "@/lib/material/registry"
import SettingItem from "../../shared/setting-item"
import SettingRange from "../../shared/setting-range"
import AppearanceTabs from "../appearance-tabs"
import BurningV2SettingsFields from "./burning-v2-settings"
import FairIsleSettingsFields from "./fair-isle-settings"
import LiquidGlassSettingsFields from "./liquid-glass-settings"
import TopoContourSettingsFields from "./topo-contour-settings"
import SunCausticsSettingsFields from "./sun-caustics-settings"

const burningTiers = ["gentle", "standard", "vivid"] as const
const burningTierAmplitude = {
  gentle: 0.6,
  standard: 1,
  vivid: 1.5,
} as const

function matchBurningTier(amplitude: number) {
  return (
    burningTiers.find(
      (tier) => Math.abs(burningTierAmplitude[tier] - amplitude) < 0.015
    ) ?? null
  )
}

export default function MaterialParameterFields({
  material,
  target,
  color,
  onChange,
  onReset,
  resetDisabled,
  renderSection,
}: {
  material: MaterialConfig
  target: MaterialTarget
  color: string
  onChange: (material: MaterialConfig) => void
  onReset?: () => void
  resetDisabled?: boolean
  renderSection: (actions?: ReactNode, fields?: ReactNode) => ReactNode
}) {
  const { t } = useTranslation()
  const id = useId()
  if (material.id === "none") return renderSection()
  if (material.id === "burning-v2") {
    return (
      <BurningV2SettingsFields
        color={color}
        value={material.params}
        onChange={(params) => onChange({ id: material.id, params })}
        onReset={onReset}
        resetDisabled={resetDisabled}
        renderSection={renderSection}
      />
    )
  }
  if (material.id === "topo-contour") {
    return (
      <TopoContourSettingsFields
        color={color}
        value={material.params}
        onChange={(params) => onChange({ id: material.id, params })}
        onReset={onReset}
        resetDisabled={resetDisabled}
        renderSection={renderSection}
      />
    )
  }
  if (material.id === "sun-caustics") {
    return (
      <SunCausticsSettingsFields
        color={color}
        value={material.params}
        onChange={(params) => onChange({ id: material.id, params })}
        onReset={onReset}
        resetDisabled={resetDisabled}
        renderSection={renderSection}
      />
    )
  }
  if (material.id === "fair-isle") {
    return (
      <FairIsleSettingsFields
        color={color}
        value={material.params}
        onChange={(patch) =>
          onChange({
            id: material.id,
            params: { ...material.params, ...patch },
          })
        }
        onReset={onReset}
        resetDisabled={resetDisabled}
        renderSection={renderSection}
      />
    )
  }
  if (material.id === "liquid-glass") {
    return (
      <LiquidGlassSettingsFields
        color={color}
        value={material.params}
        editableFields={editableGlassFields(target)}
        onChange={(patch) =>
          onChange({
            id: material.id,
            params: { ...material.params, ...patch },
          })
        }
        onReset={onReset}
        resetDisabled={resetDisabled}
        renderSection={renderSection}
      />
    )
  }

  const definition = materialRegistry.burning
  const label = t(
    target.scope === "settings" && target.placement === "control"
      ? "settings.material.textureStrength"
      : definition.rangeLabelKey
  )
  const resetLabel = t("settings.material.burningReset")
  const resetAction = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0 max-md:w-8 max-md:px-0"
      title={resetLabel}
      disabled={resetDisabled}
      onClick={
        onReset ??
        (() =>
          onChange({
            id: "burning",
            params: {
              amplitude: materialRegistry.burning.defaults.amplitude,
            },
          }))
      }
    >
      <ArrowClockwise aria-hidden="true" />
      <span className="max-md:sr-only">{resetLabel}</span>
    </Button>
  )

  return renderSection(
    resetAction,
    <>
      <AppearanceTabs
        label={t("settings.material.burningIntensity")}
        options={burningTiers}
        value={matchBurningTier(material.params.amplitude)}
        getOptionLabel={(tier) => t(`settings.material.burningTiers.${tier}`)}
        onChange={(tier) =>
          onChange({
            id: "burning",
            params: { amplitude: burningTierAmplitude[tier] },
          })
        }
      />
      <SettingItem
        label={label}
        htmlFor={id}
        wide={target.scope === "settings"}
      >
        <SettingRange
          id={id}
          label={label}
          {...definition.range}
          value={material.params.amplitude}
          onChange={(value) =>
            onChange({ id: "burning", params: { amplitude: value } })
          }
          accentColor={color}
          editable={false}
          formatValue={(value) => `${Math.round(value * 100)}%`}
        />
      </SettingItem>
    </>
  )
}
