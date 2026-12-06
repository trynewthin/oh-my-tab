import { useTranslation } from "react-i18next"
import {
  defaultsOf,
  borderKeys,
  type TabAppearance,
} from "@/lib/tab-appearance"
import {
  AppearanceGroup,
  SelectField,
  ColorModeField,
  type Option,
} from "./fields"
import { appearance, type AppearanceSectionProps } from "./types"
import SettingItem from "@/components/settings/shared/setting-item"
import TileBorderLevelField from "@/components/settings/personalization/tile-border-level-field"
import AppearanceTabs from "@/components/settings/personalization/appearance-tabs"
import { tileAppearanceLevels, tileBorderLevel } from "@/lib/tile-appearance"

const borderStyleOptions: readonly Option<TabAppearance["borderStyle"]>[] = [
  { value: "solid", labelKey: `${appearance}.borderSolid` },
  { value: "dashed", labelKey: `${appearance}.borderDashed` },
  { value: "dotted", labelKey: `${appearance}.borderDotted` },
]

export default function BorderSection({
  value: tabAppearance,
  onChange: setTabAppearance,
  defaults,
}: AppearanceSectionProps) {
  const { t } = useTranslation()
  const stroke = {
    style: tabAppearance.borderStyle,
    width: tabAppearance.borderWidth,
    opacity: tabAppearance.borderOpacity,
  }
  return (
    <AppearanceGroup
      value="border"
      resetLabel={t("settings.tabs.appearance.resetGroup", {
        group: t("settings.tabs.appearance.groups.border"),
      })}
      onReset={() => setTabAppearance(defaultsOf(borderKeys, defaults))}
    >
      <TileBorderLevelField
        stroke={stroke}
        onChange={({ style, width, opacity }) =>
          setTabAppearance({
            borderStyle: style,
            borderWidth: width,
            borderOpacity: opacity,
          })
        }
      />
      {tileBorderLevel(stroke) !== "none" && (
        <>
          <SettingItem
            label={t("settings.tabs.appearance.borderStyle")}
            htmlFor="tab-appearance-border-style"
          >
            <SelectField
              id="tab-appearance-border-style"
              value={tabAppearance.borderStyle}
              options={borderStyleOptions}
              onChange={(borderStyle) => setTabAppearance({ borderStyle })}
            />
          </SettingItem>
          <SettingItem
            label={t("settings.tabs.appearance.borderColor")}
            htmlFor="tab-appearance-border-color"
          >
            <ColorModeField
              id="tab-appearance-border-color"
              label={t("settings.tabs.appearance.borderColor")}
              value={tabAppearance.borderColor}
              inheritValue="theme"
              inheritLabelKey="settings.tabs.appearance.colorTheme"
              onChange={(borderColor) => setTabAppearance({ borderColor })}
            />
          </SettingItem>
        </>
      )}
      <AppearanceTabs
        label={t("settings.uiAppearance.shadow")}
        options={tileAppearanceLevels}
        value={tabAppearance.shadow}
        onChange={(shadow) => setTabAppearance({ shadow })}
      />
    </AppearanceGroup>
  )
}
