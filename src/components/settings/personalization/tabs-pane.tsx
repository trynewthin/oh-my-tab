import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import ColorPicker from "@/components/ui/color-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createTabItem } from "@/lib/grid/factory"
import type { TabItem, TabSize } from "@/lib/grid/types"
import type { TabAppearance } from "@/lib/tab-appearance"
import {
  tabBorderLevel,
  tabCoverageLevel,
  tabCoverageLevels,
  tabCoverageValue,
  tabDensityLevel,
  tabDensityLevels,
  tabDensityPatch,
  tabDisplayMode,
  tabDisplayModes,
  tabDisplayPatch,
  tabIconShape,
  tabIconShapePatch,
  tabIconShapes,
  tabShadowLevel,
  type TabDensityLevel,
  type TabDisplayMode,
  type TabIconShape,
} from "@/lib/tab-appearance-tiers"
import { tileAppearanceLevels } from "@/lib/tile-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingItem from "../shared/setting-item"
import AppearancePreviewStage from "./appearance-preview-stage"
import AppearancePreviewTile from "./appearance-preview-tile"
import AppearanceResetButton from "./appearance-reset-button"
import AppearanceTabs from "./appearance-tabs"
import EffectStylePicker from "./effect-style-picker"
import TabPlaybackSetting from "./tab-playback-setting"
import TileBorderLevelField from "./tile-border-level-field"

const appIcon = `${import.meta.env.BASE_URL}icons/mark-128.png`

const displayLabelKeys: Record<TabDisplayMode, string> = {
  both: "settings.tabs.appearance.displayBoth",
  icon: "settings.tabs.appearance.displayIcon",
  text: "settings.tabs.appearance.displayText",
}

const densityLabelKeys: Record<TabDensityLevel, string> = {
  compact: "settings.tabs.appearance.densityCompact",
  standard: "settings.tabs.appearance.densityStandard",
  comfortable: "settings.tabs.appearance.densityComfortable",
}

const fontFamilyOptions = ["system", "sans", "serif", "mono"] as const

const fontFamilyLabelKeys: Record<TabAppearance["fontFamily"], string> = {
  system: "settings.tabs.appearance.fontSystem",
  sans: "settings.tabs.appearance.fontSans",
  serif: "settings.tabs.appearance.fontSerif",
  mono: "settings.tabs.appearance.fontMono",
}

const iconShapeLabelKeys: Record<TabIconShape, string> = {
  sharp: "settings.tabs.appearance.iconShapeSharp",
  rounded: "settings.tabs.appearance.iconShapeRounded",
  circle: "settings.tabs.appearance.iconShapeCircle",
}

function previewTab(name: string, size: TabSize): TabItem {
  return {
    ...createTabItem({
      name,
      url: "https://oh-my-tab.example",
    }),
    size,
    icon: appIcon,
  }
}

export default function TabsPane() {
  const { t } = useTranslation()
  const color = useHomeSettingsStore((state) => state.color)
  const tabAppearance = useHomeSettingsStore((state) => state.tabAppearance)
  const squareTabAppearance = useHomeSettingsStore(
    (state) => state.squareTabAppearance
  )
  const tabTexture = useHomeSettingsStore((state) => state.tabTexture)
  const tabEffectCoverage = useHomeSettingsStore(
    (state) => state.tabEffectCoverage
  )
  const squareTabEffectCoverage = useHomeSettingsStore(
    (state) => state.squareTabEffectCoverage
  )
  const dynamicEffect = useHomeSettingsStore(
    (state) => state.newTabsDynamicEffect
  )
  const applyUnifiedTabAppearance = useHomeSettingsStore(
    (state) => state.applyUnifiedTabAppearance
  )
  const setUnifiedTabTexture = useHomeSettingsStore(
    (state) => state.setUnifiedTabTexture
  )
  const setUnifiedTabEffectCoverage = useHomeSettingsStore(
    (state) => state.setUnifiedTabEffectCoverage
  )
  const resetAllTabStyles = useHomeSettingsStore(
    (state) => state.resetAllTabStyles
  )

  const samples = useMemo(
    () => [
      {
        item: previewTab("Oh My Tab", "medium"),
        className: "top-[10%] left-[4%] -rotate-3",
      },
      {
        item: previewTab(t("settings.previews.newTab"), "small"),
        className: "top-[66%] left-[4%] rotate-1",
      },
      {
        item: previewTab("Oh My Tab", "square-medium"),
        className: "top-[10%] left-[max(60%,16.75rem)] rotate-3",
      },
      {
        item: previewTab(t("settings.previews.extensions"), "square-small"),
        className: "top-[58%] left-[max(77%,21.5rem)] -rotate-6",
      },
    ],
    [t]
  )

  function applyBoth(patch: Partial<TabAppearance>) {
    applyUnifiedTabAppearance({ strip: patch, square: patch })
  }

  const display = tabDisplayMode(tabAppearance, squareTabAppearance)
  const density = tabDensityLevel(tabAppearance, squareTabAppearance)
  const iconShape = tabIconShape(tabAppearance, squareTabAppearance)
  const coverage = tabCoverageLevel(tabEffectCoverage, squareTabEffectCoverage)
  const borderLevel = tabBorderLevel(tabAppearance, squareTabAppearance)
  const shadow = tabShadowLevel(tabAppearance, squareTabAppearance)
  const borderStroke = {
    style: tabAppearance.borderStyle,
    width: tabAppearance.borderWidth,
    opacity: tabAppearance.borderOpacity,
  }
  const visibleBorderStyle =
    tabAppearance.borderStyle === "none" ? "solid" : tabAppearance.borderStyle

  return (
    <>
      <AppearancePreviewStage>
        {samples.map(({ item, className }) => (
          <AppearancePreviewTile
            key={item.id}
            item={{ ...item, color, dynamicEffect }}
            className={className}
          />
        ))}
      </AppearancePreviewStage>
      <AppearanceTabs
        label={t("settings.tabs.appearance.display")}
        options={tabDisplayModes}
        value={display}
        getOptionLabel={(option) => t(displayLabelKeys[option])}
        onChange={(next) => applyUnifiedTabAppearance(tabDisplayPatch(next))}
      />
      <AppearanceTabs
        label={t("settings.tabs.appearance.density")}
        options={tabDensityLevels}
        value={density}
        getOptionLabel={(option) => t(densityLabelKeys[option])}
        onChange={(next) => applyUnifiedTabAppearance(tabDensityPatch(next))}
      />
      {display !== "icon" && (
        <SettingItem
          label={t("settings.tabs.appearance.fontFamily")}
          htmlFor="tab-font-family"
        >
          <Select
            value={tabAppearance.fontFamily}
            onValueChange={(value) => {
              const fontFamily = fontFamilyOptions.find(
                (option) => option === value
              )
              if (fontFamily) applyBoth({ fontFamily })
            }}
          >
            <SelectTrigger id="tab-font-family" className="w-full">
              <SelectValue>
                {t(fontFamilyLabelKeys[tabAppearance.fontFamily])}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {fontFamilyOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(fontFamilyLabelKeys[option])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingItem>
      )}
      {display !== "text" && (
        <AppearanceTabs
          label={t("settings.tabs.appearance.iconShape")}
          options={tabIconShapes}
          value={iconShape}
          getOptionLabel={(option) => t(iconShapeLabelKeys[option])}
          onChange={(next) =>
            applyUnifiedTabAppearance(tabIconShapePatch(next))
          }
        />
      )}
      <TabPlaybackSetting />
      <SettingItem label={t("settings.tabs.texture")}>
        <EffectStylePicker
          value={tabTexture}
          color={color}
          onChange={setUnifiedTabTexture}
          labelKey="settings.tabs.texture"
        />
      </SettingItem>
      {tabTexture !== "none" && (
        <AppearanceTabs
          label={t("settings.tabs.effectCoverage")}
          options={tabCoverageLevels}
          value={coverage}
          onChange={(next) =>
            setUnifiedTabEffectCoverage(tabCoverageValue(next))
          }
        />
      )}
      <TileBorderLevelField
        stroke={borderStroke}
        level={borderLevel}
        onChange={({ style, width, opacity }) =>
          applyBoth({
            borderStyle: style,
            borderWidth: width,
            borderOpacity: opacity,
          })
        }
      />
      {borderLevel !== "none" && (
        <>
          <SettingItem
            label={t("settings.tabs.appearance.borderStyle")}
            htmlFor="tab-border-style"
          >
            <Select
              value={visibleBorderStyle}
              onValueChange={(value) => {
                if (
                  value === "solid" ||
                  value === "dashed" ||
                  value === "dotted"
                )
                  applyBoth({ borderStyle: value })
              }}
            >
              <SelectTrigger id="tab-border-style" className="w-full">
                <SelectValue>
                  {t(`settings.folders.borderStyles.${visibleBorderStyle}`)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(["solid", "dashed", "dotted"] as const).map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`settings.folders.borderStyles.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingItem>
          <SettingItem
            label={t("settings.tabs.appearance.borderColor")}
            htmlFor="tab-border-color"
          >
            <div className="space-y-2">
              <Select
                value={
                  tabAppearance.borderColor === "theme" ? "theme" : "custom"
                }
                onValueChange={(value) => {
                  if (value === "theme") applyBoth({ borderColor: "theme" })
                  else if (
                    value === "custom" &&
                    tabAppearance.borderColor === "theme"
                  )
                    applyBoth({ borderColor: "#808080" })
                }}
              >
                <SelectTrigger id="tab-border-color" className="w-full">
                  <SelectValue>
                    {t(
                      tabAppearance.borderColor === "theme"
                        ? "settings.tabs.appearance.colorTheme"
                        : "settings.tabs.appearance.colorCustom"
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="theme">
                    {t("settings.tabs.appearance.colorTheme")}
                  </SelectItem>
                  <SelectItem value="custom">
                    {t("settings.tabs.appearance.colorCustom")}
                  </SelectItem>
                </SelectContent>
              </Select>
              {tabAppearance.borderColor !== "theme" && (
                <ColorPicker
                  label={t("settings.tabs.appearance.borderColor")}
                  value={tabAppearance.borderColor}
                  onChange={(borderColor) => applyBoth({ borderColor })}
                />
              )}
            </div>
          </SettingItem>
        </>
      )}
      <AppearanceTabs
        label={t("settings.uiAppearance.shadow")}
        options={tileAppearanceLevels}
        value={shadow}
        onChange={(next) => applyBoth({ shadow: next })}
      />
      <AppearanceResetButton
        label={t("settings.tabs.resetStyle")}
        onReset={resetAllTabStyles}
      />
    </>
  )
}
