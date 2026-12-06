import { useTranslation } from "react-i18next"
import { defaultsOf, textKeys, type TabAppearance } from "@/lib/tab-appearance"
import {
  AppearanceGroup,
  SelectField,
  ColorModeField,
  type Option,
} from "./fields"
import { appearance, type AppearanceSectionProps } from "./types"
import SettingItem from "@/components/settings/shared/setting-item"
import RangeField from "@/components/settings/shared/setting-range"

type FontWeightValue = "400" | "500" | "600" | "700"

const fontFamilyOptions: readonly Option<TabAppearance["fontFamily"]>[] = [
  { value: "system", labelKey: `${appearance}.fontSystem` },
  { value: "sans", labelKey: `${appearance}.fontSans` },
  { value: "serif", labelKey: `${appearance}.fontSerif` },
  { value: "mono", labelKey: `${appearance}.fontMono` },
]

const fontWeightOptions: readonly Option<FontWeightValue>[] = [
  { value: "400", labelKey: `${appearance}.fontWeight400` },
  { value: "500", labelKey: `${appearance}.fontWeight500` },
  { value: "600", labelKey: `${appearance}.fontWeight600` },
  { value: "700", labelKey: `${appearance}.fontWeight700` },
]

const textAlignOptions: readonly Option<TabAppearance["textAlign"]>[] = [
  { value: "left", labelKey: `${appearance}.textAlignLeft` },
  { value: "center", labelKey: `${appearance}.textAlignCenter` },
  { value: "right", labelKey: `${appearance}.textAlignRight` },
]

const textOverflowOptions: readonly Option<TabAppearance["textOverflow"]>[] = [
  { value: "ellipsis", labelKey: `${appearance}.overflowEllipsis` },
  { value: "clip", labelKey: `${appearance}.overflowClip` },
]

export default function TextSection({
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
      value="text"
      resetLabel={t("settings.tabs.appearance.resetGroup", {
        group: t("settings.tabs.appearance.groups.text"),
      })}
      onReset={() => setTabAppearance(defaultsOf(textKeys, defaults))}
    >
      <SettingItem
        label={t("settings.tabs.appearance.fontFamily")}
        htmlFor="tab-appearance-font-family"
      >
        <SelectField
          id="tab-appearance-font-family"
          value={tabAppearance.fontFamily}
          options={fontFamilyOptions}
          onChange={(fontFamily) => setTabAppearance({ fontFamily })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.fontSize")}
        htmlFor="tab-appearance-font-size"
      >
        <RangeField
          id="tab-appearance-font-size"
          label={t("settings.tabs.appearance.fontSize")}
          unit="px"
          value={tabAppearance.fontSize}
          min={8}
          max={40}
          accentColor={color}
          onChange={(fontSize) => setTabAppearance({ fontSize })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.fontWeight")}
        htmlFor="tab-appearance-font-weight"
      >
        <SelectField
          id="tab-appearance-font-weight"
          value={String(tabAppearance.fontWeight) as FontWeightValue}
          options={fontWeightOptions}
          onChange={(fontWeight) =>
            setTabAppearance({
              fontWeight: Number(fontWeight) as TabAppearance["fontWeight"],
            })
          }
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.textColor")}
        htmlFor="tab-appearance-text-color"
      >
        <ColorModeField
          id="tab-appearance-text-color"
          label={t("settings.tabs.appearance.textColor")}
          value={tabAppearance.textColor}
          inheritValue="theme"
          inheritLabelKey="settings.tabs.appearance.colorTheme"
          onChange={(textColor) => setTabAppearance({ textColor })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.textOpacity")}
        htmlFor="tab-appearance-text-opacity"
      >
        <RangeField
          id="tab-appearance-text-opacity"
          label={t("settings.tabs.appearance.textOpacity")}
          unit="%"
          value={tabAppearance.textOpacity}
          min={0}
          max={100}
          accentColor={color}
          onChange={(textOpacity) => setTabAppearance({ textOpacity })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.textAlign")}
        htmlFor="tab-appearance-text-align"
      >
        <SelectField
          id="tab-appearance-text-align"
          value={tabAppearance.textAlign}
          options={textAlignOptions}
          onChange={(textAlign) => setTabAppearance({ textAlign })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.lineHeight")}
        htmlFor="tab-appearance-line-height"
      >
        <RangeField
          id="tab-appearance-line-height"
          label={t("settings.tabs.appearance.lineHeight")}
          value={tabAppearance.lineHeight}
          min={1}
          max={2}
          step={0.05}
          accentColor={color}
          onChange={(lineHeight) => setTabAppearance({ lineHeight })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.letterSpacing")}
        htmlFor="tab-appearance-letter-spacing"
      >
        <RangeField
          id="tab-appearance-letter-spacing"
          label={t("settings.tabs.appearance.letterSpacing")}
          unit="px"
          value={tabAppearance.letterSpacing}
          min={-2}
          max={8}
          step={0.1}
          accentColor={color}
          onChange={(letterSpacing) => setTabAppearance({ letterSpacing })}
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.maxLines")}
        htmlFor="tab-appearance-max-lines"
      >
        <RangeField
          id="tab-appearance-max-lines"
          label={t("settings.tabs.appearance.maxLines")}
          value={tabAppearance.maxLines}
          min={1}
          max={4}
          accentColor={color}
          onChange={(maxLines) =>
            setTabAppearance({
              maxLines: maxLines as TabAppearance["maxLines"],
            })
          }
        />
      </SettingItem>
      <SettingItem
        label={t("settings.tabs.appearance.textOverflow")}
        htmlFor="tab-appearance-text-overflow"
      >
        <SelectField
          id="tab-appearance-text-overflow"
          value={tabAppearance.textOverflow}
          options={textOverflowOptions}
          onChange={(textOverflow) => setTabAppearance({ textOverflow })}
        />
      </SettingItem>
    </AppearanceGroup>
  )
}
