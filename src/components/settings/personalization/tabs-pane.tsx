import PreviewSettings from "../shared/preview-settings"
import { Cards, SquaresFour } from "@phosphor-icons/react"
import { getItemGridDimensions, occupancyMark } from "@/lib/grid/registry"
import { useTabStyle } from "@/components/grid/shared/use-tab-style"
import {
  maxTabFontSize,
  tabFontFamilies,
  tabLayouts,
  type TabLayout,
  type TabSizeStyle,
} from "@/lib/appearance/tab-size-style"
import { useTranslation } from "react-i18next"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { isSquareTabSize, type TabSize } from "@/lib/grid/types"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"
import {
  tabCoverageLevel,
  tabCoverageLevels,
  tabCoverageValue,
  tabDensityLevel,
  tabDensityLevels,
  tabDensityPatch,
  tabShapeDensity,
  tabDisplayMode,
  tabDisplayModes,
  tabDisplayPatch,
  tabIconShape,
  tabIconShapePatch,
  tabIconShapes,
  type TabDensityLevel,
  type TabDisplayMode,
  type TabIconShape,
} from "@/lib/appearance/tab-appearance-tiers"
import CardFrameControls from "./card-frame-controls"
import ResetOption from "./reset-option"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingItem from "../shared/setting-item"
import SettingRange from "../shared/setting-range"
import TabStylePreview from "./tab-style-preview"
import IconProtectionSettings from "./icon-protection-settings"
import CardStyleSection from "./card-style-section"
import AppearanceTabs from "./appearance-tabs"
import EffectStylePicker from "./effect-style-picker"
import TabPlaybackSetting from "./tab-playback-setting"
import { Switch } from "@/components/ui/switch"
import { settingsControlSurface } from "../shared/control-styles"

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

export default function TabsPane({ size }: { size?: TabSize }) {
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
  const transitionsEnabled = useHomeSettingsStore(
    (state) => state.transitionsEnabled
  )
  const setTransitionsEnabled = useHomeSettingsStore(
    (state) => state.setTransitionsEnabled
  )

  const { appearance, texture, coverage: effectiveCoverage } = useTabStyle(size)
  const override = useHomeSettingsStore(
    (state) => size && state.tabSizeStyles[size]
  )
  const setSizeStyle = useHomeSettingsStore((state) => state.setTabSizeStyle)
  const dimensions = size && getItemGridDimensions({ kind: "tab", size })
  const title = dimensions
    ? t("settings.tabs.sizeTitle", {
        size: occupancyMark(dimensions.width, dimensions.height),
      })
    : t("settings.tabs.generalTitle")
  const iconOnly = size === "square-small"
  const display = iconOnly
    ? "icon"
    : size
      ? appearance.display
      : tabDisplayMode(tabAppearance, squareTabAppearance)
  const density = size
    ? (override?.density ??
      tabShapeDensity(
        isSquareTabSize(size) ? squareTabAppearance : tabAppearance,
        isSquareTabSize(size) ? "square" : "strip"
      ))
    : tabDensityLevel(tabAppearance, squareTabAppearance)
  const iconShape = size
    ? tabIconShape(appearance, appearance)
    : tabIconShape(tabAppearance, squareTabAppearance)
  const coverage = size
    ? tabCoverageLevel(effectiveCoverage, effectiveCoverage)
    : tabCoverageLevel(tabEffectCoverage, squareTabEffectCoverage)
  const material = size ? texture : tabTexture

  function resetAction(key: keyof TabSizeStyle, label: string) {
    if (!size || override?.[key] === undefined) return
    return (
      <ResetOption
        label={label}
        onReset={() => setSizeStyle(size, { [key]: undefined })}
      />
    )
  }

  function applyBoth(patch: Partial<TabAppearance>) {
    applyUnifiedTabAppearance({ strip: patch, square: patch })
  }

  return (
    <PreviewSettings
      label={t("settings.tabs.configuration")}
      preview={<TabStylePreview size={size} />}
    >
      <CardStyleSection
        title={title}
        description={
          !size && (
            <div className="space-y-2">
              <p>{t("settings.tabs.inheritance")}</p>
              <p>{t("settings.tabs.restoreInheritance")}</p>
              <p>{t("settings.tabs.materialPriority")}</p>
            </div>
          )
        }
        icon={size ? <Cards /> : <SquaresFour />}
        resetLabel={t(
          size ? "settings.tabs.resetSize" : "settings.tabs.resetStyle"
        )}
        onReset={size ? () => setSizeStyle(size, null) : resetAllTabStyles}
      >
        <CardFrameControls scope={size} />
        {!iconOnly && (
          <AppearanceTabs
            labelAction={resetAction(
              "display",
              t("settings.tabs.appearance.display")
            )}
            label={t("settings.tabs.appearance.display")}
            options={tabDisplayModes}
            value={display}
            getOptionLabel={(option) => t(displayLabelKeys[option])}
            onChange={(next) =>
              size
                ? setSizeStyle(size, { display: next })
                : applyUnifiedTabAppearance(tabDisplayPatch(next))
            }
          />
        )}
        {size && !iconOnly && display === "both" && (
          <AppearanceTabs<TabLayout>
            label={t("settings.tabs.layout")}
            labelAction={resetAction("layout", t("settings.tabs.layout"))}
            options={tabLayouts[size]}
            value={
              override?.layout ?? (isSquareTabSize(size) ? "stack" : "split")
            }
            getOptionLabel={(option) => t(`settings.tabs.layouts.${option}`)}
            onChange={(layout) => setSizeStyle(size, { layout })}
          />
        )}
        <AppearanceTabs
          labelAction={resetAction(
            "density",
            t("settings.tabs.appearance.density")
          )}
          label={t("settings.tabs.appearance.density")}
          options={tabDensityLevels}
          value={density}
          getOptionLabel={(option) => t(densityLabelKeys[option])}
          onChange={(next) =>
            size
              ? setSizeStyle(size, { density: next })
              : applyUnifiedTabAppearance(tabDensityPatch(next))
          }
        />
        {display !== "icon" && (
          <SettingItem
            label={t("settings.tabs.appearance.fontFamily")}
            labelAction={resetAction(
              "fontFamily",
              t("settings.tabs.appearance.fontFamily")
            )}
            htmlFor="tab-font-family"
          >
            <Select
              value={size ? appearance.fontFamily : tabAppearance.fontFamily}
              onValueChange={(value) => {
                const fontFamily = tabFontFamilies.find(
                  (option) => option === value
                )
                if (!fontFamily) return
                if (size) setSizeStyle(size, { fontFamily })
                else applyBoth({ fontFamily })
              }}
            >
              <SelectTrigger id="tab-font-family" className="w-full">
                <SelectValue>
                  {t(
                    fontFamilyLabelKeys[
                      size ? appearance.fontFamily : tabAppearance.fontFamily
                    ]
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {tabFontFamilies.map((option) => (
                  <SelectItem key={option} value={option}>
                    {t(fontFamilyLabelKeys[option])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingItem>
        )}
        {size && display !== "icon" && (
          <SettingItem
            label={t("settings.tabs.fontSize")}
            labelAction={resetAction("fontSize", t("settings.tabs.fontSize"))}
            htmlFor="tab-font-size"
          >
            <SettingRange
              id="tab-font-size"
              label={t("settings.tabs.fontSize")}
              value={appearance.fontSize}
              min={10}
              max={maxTabFontSize(size)}
              unit="px"
              onChange={(fontSize) => setSizeStyle(size, { fontSize })}
            />
          </SettingItem>
        )}
        {size && display !== "text" && (
          <SettingItem
            label={t("settings.tabs.iconScale")}
            labelAction={resetAction("iconScale", t("settings.tabs.iconScale"))}
            htmlFor="tab-icon-scale"
          >
            <SettingRange
              id="tab-icon-scale"
              label={t("settings.tabs.iconScale")}
              value={appearance.iconScale}
              min={50}
              max={150}
              unit="%"
              onChange={(iconScale) => setSizeStyle(size, { iconScale })}
            />
          </SettingItem>
        )}
        {display !== "text" && (
          <AppearanceTabs
            labelAction={resetAction(
              "iconShape",
              t("settings.tabs.appearance.iconShape")
            )}
            label={t("settings.tabs.appearance.iconShape")}
            options={tabIconShapes}
            value={iconShape}
            getOptionLabel={(option) => t(iconShapeLabelKeys[option])}
            onChange={(next) =>
              size
                ? setSizeStyle(size, { iconShape: next })
                : applyUnifiedTabAppearance(tabIconShapePatch(next))
            }
          />
        )}
        {!size && <TabPlaybackSetting />}
        {!size && (
          <SettingItem label={t("settings.material.transition")}>
            <Switch
              aria-label={t("settings.material.transition")}
              checked={transitionsEnabled}
              className={`justify-self-end ${settingsControlSurface} focus-visible:border-ring`}
              style={{
                backgroundColor: transitionsEnabled ? color : undefined,
              }}
              onCheckedChange={setTransitionsEnabled}
            />
          </SettingItem>
        )}
        <SettingItem
          label={t("settings.tabs.texture")}
          labelAction={resetAction("texture", t("settings.tabs.texture"))}
        >
          <EffectStylePicker
            value={material}
            color={color}
            onChange={(next) =>
              size
                ? setSizeStyle(size, { texture: next })
                : setUnifiedTabTexture(next)
            }
            labelKey="settings.tabs.texture"
          />
        </SettingItem>
        {!iconOnly && material !== "none" && (
          <AppearanceTabs
            labelAction={resetAction(
              "coverage",
              t("settings.tabs.effectCoverage")
            )}
            label={t("settings.tabs.effectCoverage")}
            options={tabCoverageLevels}
            value={coverage}
            onChange={(next) =>
              size
                ? setSizeStyle(size, { coverage: next })
                : setUnifiedTabEffectCoverage(tabCoverageValue(next))
            }
          />
        )}
      </CardStyleSection>
      {!size && <IconProtectionSettings />}
    </PreviewSettings>
  )
}
