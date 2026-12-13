import { useId, useMemo, useRef, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { isMaterialCustomized, resolveMaterials } from "@/lib/material/config"
import { createFairIsleTexture } from "@/lib/material/fair-isle"
import {
  materialRegistry,
  type MaterialConfig,
  type TunableMaterialStyle,
} from "@/lib/material/registry"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import PreviewSettings from "../../shared/preview-settings"
import SettingSection from "../../shared/setting-section"
import MaterialParameterFields from "./material-parameter-fields"
import MaterialStage from "./material-stage"

export default function MaterialPane({
  style = "burning",
}: {
  style?: TunableMaterialStyle
}) {
  const { t } = useTranslation()
  const id = useId()
  const selectedOption = materialRegistry[style]
  const defaults = useMaterialDefaults()
  const fairIsleSettings = defaults.fairIsle
  const color = useHomeSettingsStore((state) => state.color)
  const setMaterialPreference = useHomeSettingsStore(
    (state) => state.setMaterialPreference
  )
  const configurationRef = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const { seed, motifs, colors, bands, symmetry, mode } = fairIsleSettings
  const fairIsleTexture = useMemo(
    () =>
      createFairIsleTexture({ seed, motifs, colors, bands, symmetry, mode }),
    [seed, motifs, colors, bands, symmetry, mode]
  )

  const target = {
    scope: "preview",
    placement: "background",
  } as const
  const materials = resolveMaterials(target, defaults)
  const customized = isMaterialCustomized(style, defaults)

  const changeMaterialParameters = (config: MaterialConfig) => {
    if (config.id === "none") return
    if (
      config.id === "fair-isle" &&
      (config.params.seed !== fairIsleSettings.seed ||
        config.params.motifs !== fairIsleSettings.motifs ||
        config.params.bands !== fairIsleSettings.bands ||
        config.params.symmetry !== fairIsleSettings.symmetry)
    ) {
      setOffset({ x: 0, y: 0 })
    }
    setMaterialPreference(config)
  }

  const renderSection = (actions?: ReactNode, fields?: ReactNode) => (
    <SettingSection
      id={`${id}-configuration`}
      title={t(selectedOption.labelKey)}
      description={t(`settings.material.descriptions.${style}`)}
      actions={actions}
    >
      {fields}
    </SettingSection>
  )

  return (
    <PreviewSettings
      label={t("settings.material.configuration")}
      configurationRef={configurationRef}
      preview={
        <MaterialStage
          style={style}
          color={color}
          materials={materials}
          fairIsle={{ texture: fairIsleTexture, offset }}
          onFairIslePan={(x, y) =>
            setOffset((previous) => ({ x: previous.x + x, y: previous.y + y }))
          }
        />
      }
    >
      <MaterialParameterFields
        material={materials[style]}
        target={target}
        color={color}
        resetDisabled={!customized}
        renderSection={renderSection}
        onChange={changeMaterialParameters}
      />
    </PreviewSettings>
  )
}
