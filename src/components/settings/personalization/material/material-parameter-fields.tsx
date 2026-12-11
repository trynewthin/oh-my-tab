import { useId, type ComponentProps, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  editableGlassFields,
  materialRegistry,
  starTrailModes,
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

type FairIslePreviewFields = Pick<
  ComponentProps<typeof FairIsleSettingsFields>,
  "preview" | "setPreview" | "getPreviewFrame" | "texture"
>

export default function MaterialParameterFields({
  material,
  target,
  color,
  fairIsle,
  onChange,
  onReset,
  resetDisabled,
  renderSection,
  children,
}: {
  material: MaterialConfig
  target: MaterialTarget
  color: string
  fairIsle?: FairIslePreviewFields
  onChange: (material: MaterialConfig) => void
  onReset?: () => void
  resetDisabled?: boolean
  renderSection: (actions?: ReactNode, fields?: ReactNode) => ReactNode
  children?: ReactNode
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
      >
        {children}
      </BurningV2SettingsFields>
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
      >
        {children}
      </TopoContourSettingsFields>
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
      >
        {children}
      </SunCausticsSettingsFields>
    )
  }
  if (material.id === "fair-isle") {
    return (
      <FairIsleSettingsFields
        {...fairIsle}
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

  const definition = materialRegistry[material.id]
  const label = t(
    target.scope === "settings" && target.placement === "control"
      ? "settings.material.textureStrength"
      : definition.rangeLabelKey
  )
  return renderSection(
    undefined,
    <>
      {material.id === "star-trails" && (
        <AppearanceTabs
          label={t("settings.material.runningMode")}
          options={starTrailModes}
          value={material.params.mode}
          getOptionLabel={(mode) => t(`settings.material.${mode}`)}
          onChange={(mode) =>
            onChange({ id: material.id, params: { ...material.params, mode } })
          }
        />
      )}
      <SettingItem
        label={label}
        htmlFor={id}
        wide={target.scope === "settings"}
      >
        <SettingRange
          id={id}
          label={label}
          {...definition.range}
          value={
            material.id === "star-trails"
              ? material.params.speed
              : material.params.amplitude
          }
          onChange={(value) =>
            onChange(
              material.id === "star-trails"
                ? {
                    id: material.id,
                    params: { ...material.params, speed: value },
                  }
                : { id: material.id, params: { amplitude: value } }
            )
          }
          accentColor={color}
          editable={false}
          formatValue={(value) => `${Math.round(value * 100)}%`}
        />
      </SettingItem>
      {children}
    </>
  )
}
