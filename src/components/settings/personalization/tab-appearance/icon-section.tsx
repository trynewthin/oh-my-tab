import { useTranslation } from "react-i18next"
import { defaultsOf, iconKeys, type TabAppearance } from "@/lib/tab-appearance"
import { AppearanceGroup, SelectField, type Option } from "./fields"
import { appearance, type AppearanceSectionProps } from "./types"
import SettingItem from "@/components/settings/shared/setting-item"
import RangeField from "@/components/settings/shared/setting-range"

const iconFitOptions: readonly Option<TabAppearance["iconFit"]>[] = [
  { value: "contain", labelKey: `${appearance}.iconContain` },
  { value: "cover", labelKey: `${appearance}.iconCover` },
]

export default function IconSection({
  value: tabAppearance,
  onChange: setTabAppearance,
  defaults,
  color,
}: AppearanceSectionProps & {
  color: string
}) {
  const { t } = useTranslation()

  return (
    <AppearanceGroup
      value="icon"
      resetLabel={t("settings.tabs.appearance.resetGroup", {
        group: t("settings.tabs.appearance.groups.icon"),
      })}
      onReset={() => setTabAppearance(defaultsOf(iconKeys, defaults))}
    >
      <SettingItem
        label={t("settings.tabs.appearance.iconScale")}
        htmlFor="tab-appearance-icon-scale"
        description={t("settings.tabs.appearance.iconScaleHint")}
      >
        <RangeField
          id="tab-appearance-icon-scale"
          label={t("settings.tabs.appearance.iconScale")}
          unit="%"
          value={tabAppearance.iconScale}
          min={25}
          max={200}
          accentColor={color}
          onChange={(iconScale) => setTabAppearance({ iconScale })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.iconOpacity")}
        htmlFor="tab-appearance-icon-opacity"
      >
        <RangeField
          id="tab-appearance-icon-opacity"
          label={t("settings.tabs.appearance.iconOpacity")}
          unit="%"
          value={tabAppearance.iconOpacity}
          min={0}
          max={100}
          accentColor={color}
          onChange={(iconOpacity) => setTabAppearance({ iconOpacity })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.iconFit")}
        htmlFor="tab-appearance-icon-fit"
      >
        <SelectField
          id="tab-appearance-icon-fit"
          value={tabAppearance.iconFit}
          options={iconFitOptions}
          onChange={(iconFit) => setTabAppearance({ iconFit })}
        />
      </SettingItem>
    </AppearanceGroup>
  )
}
