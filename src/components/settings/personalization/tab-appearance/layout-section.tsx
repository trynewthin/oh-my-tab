import { useTranslation } from "react-i18next"
import {
  defaultsOf,
  layoutKeys,
  type TabAppearance,
} from "@/lib/tab-appearance"
import { AppearanceGroup, SelectField, type Option } from "./fields"
import { appearance, type AppearanceSectionProps } from "./types"
import SettingItem from "@/components/settings/shared/setting-item"
import RangeField from "@/components/settings/shared/setting-range"

const displayOptions: readonly Option<TabAppearance["display"]>[] = [
  { value: "both", labelKey: `${appearance}.displayBoth` },
  { value: "icon", labelKey: `${appearance}.displayIcon` },
  { value: "text", labelKey: `${appearance}.displayText` },
]

const directionOptions: readonly Option<TabAppearance["direction"]>[] = [
  { value: "left", labelKey: `${appearance}.directionLeft` },
  { value: "right", labelKey: `${appearance}.directionRight` },
  { value: "top", labelKey: `${appearance}.directionTop` },
  { value: "bottom", labelKey: `${appearance}.directionBottom` },
]

const justifyOptions: readonly Option<TabAppearance["justify"]>[] = [
  { value: "start", labelKey: `${appearance}.justifyStart` },
  { value: "center", labelKey: `${appearance}.justifyCenter` },
  { value: "end", labelKey: `${appearance}.justifyEnd` },
  { value: "between", labelKey: `${appearance}.justifyBetween` },
]

const alignOptions: readonly Option<TabAppearance["align"]>[] = [
  { value: "start", labelKey: `${appearance}.alignStart` },
  { value: "center", labelKey: `${appearance}.alignCenter` },
  { value: "end", labelKey: `${appearance}.alignEnd` },
]

export default function LayoutSection({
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
      value="layout"
      resetLabel={t("settings.tabs.appearance.resetGroup", {
        group: t("settings.tabs.appearance.groups.layout"),
      })}
      onReset={() => setTabAppearance(defaultsOf(layoutKeys, defaults))}
    >
      <SettingItem
        label={t("settings.tabs.appearance.display")}
        htmlFor="tab-appearance-display"
      >
        <SelectField
          id="tab-appearance-display"
          value={tabAppearance.display}
          options={displayOptions}
          onChange={(display) => setTabAppearance({ display })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.direction")}
        htmlFor="tab-appearance-direction"
      >
        <SelectField
          id="tab-appearance-direction"
          value={tabAppearance.direction}
          options={directionOptions}
          onChange={(direction) => setTabAppearance({ direction })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.justify")}
        htmlFor="tab-appearance-justify"
      >
        <SelectField
          id="tab-appearance-justify"
          value={tabAppearance.justify}
          options={justifyOptions}
          onChange={(justify) => setTabAppearance({ justify })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.align")}
        htmlFor="tab-appearance-align"
      >
        <SelectField
          id="tab-appearance-align"
          value={tabAppearance.align}
          options={alignOptions}
          onChange={(align) => setTabAppearance({ align })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.paddingX")}
        htmlFor="tab-appearance-padding-x"
      >
        <RangeField
          id="tab-appearance-padding-x"
          label={t("settings.tabs.appearance.paddingX")}
          unit="px"
          value={tabAppearance.paddingX}
          min={0}
          max={48}
          accentColor={color}
          onChange={(paddingX) => setTabAppearance({ paddingX })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.paddingY")}
        htmlFor="tab-appearance-padding-y"
      >
        <RangeField
          id="tab-appearance-padding-y"
          label={t("settings.tabs.appearance.paddingY")}
          unit="px"
          value={tabAppearance.paddingY}
          min={0}
          max={48}
          accentColor={color}
          onChange={(paddingY) => setTabAppearance({ paddingY })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.gap")}
        htmlFor="tab-appearance-gap"
      >
        <RangeField
          id="tab-appearance-gap"
          label={t("settings.tabs.appearance.gap")}
          unit="px"
          value={tabAppearance.gap}
          min={0}
          max={48}
          accentColor={color}
          onChange={(gap) => setTabAppearance({ gap })}
        />
      </SettingItem>
    </AppearanceGroup>
  )
}
