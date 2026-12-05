import { ArrowCounterClockwise } from "@phosphor-icons/react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { Button } from "@/components/ui/button"
import { materialOverride, resolveMaterials } from "@/lib/material/config"
import { materialRegistry, type MaterialStyle } from "@/lib/material/registry"
import {
  settingsMaterialTargets,
  type SettingsAppearance,
  type SettingsMaterialParameters,
  type SettingsMaterialSlot,
} from "@/lib/ui-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import MaterialParameterFields from "./material-parameter-fields"

export function SettingsMaterialParametersFields({
  slot,
  material,
  appearance,
  onPatch,
  onReset,
}: {
  slot: SettingsMaterialSlot
  material: Exclude<MaterialStyle, "none">
  appearance?: SettingsAppearance
  onPatch: (patch: SettingsMaterialParameters) => void
  onReset: () => void
}) {
  const { t } = useTranslation()
  const color = useHomeSettingsStore((state) => state.color)
  const defaults = useMaterialDefaults()
  const overrides = appearance?.materialParameters?.[slot]
  const target = settingsMaterialTargets[slot]
  const definition = materialRegistry[material]
  const config = resolveMaterials(target, defaults, overrides)[material]
  const showReset = "range" in definition && overrides?.[material] !== undefined

  const renderSection = (actions?: ReactNode, fields?: ReactNode) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-medium text-muted-foreground">
          {t(definition.labelKey)}
        </h4>
        {actions}
        {showReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={onReset}
          >
            <ArrowCounterClockwise aria-hidden="true" />
            {t("settings.material.resetParameters")}
          </Button>
        )}
      </div>
      {fields}
    </div>
  )

  return (
    <MaterialParameterFields
      material={config}
      target={target}
      color={color}
      onChange={(next) => onPatch(materialOverride(next))}
      onReset={onReset}
      resetDisabled={overrides?.[material] === undefined}
      renderSection={renderSection}
    />
  )
}
