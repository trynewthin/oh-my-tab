import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useTranslation } from "react-i18next"
import {
  defaultsOf,
  backgroundKeys,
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
import RangeField from "@/components/settings/shared/setting-range"
import ColorPicker from "@/components/ui/color-picker"
import { Switch } from "@/components/ui/switch"
import { settingsControlClassName } from "@/components/settings/shared/control-styles"
import type { ReactNode } from "react"

const backgroundModeOptions: readonly Option<
  TabAppearance["backgroundMode"]
>[] = [
  { value: "default", labelKey: `${appearance}.backgroundDefault` },
  { value: "transparent", labelKey: `${appearance}.backgroundTransparent` },
  { value: "solid", labelKey: `${appearance}.backgroundSolid` },
  { value: "gradient", labelKey: `${appearance}.backgroundGradient` },
]

export default function BackgroundSection({
  value: tabAppearance,
  onChange: setTabAppearance,
  defaults,
  color,
  backgroundControls,
  onResetBackground,
}: AppearanceSectionProps & {
  color: string
  backgroundControls: ReactNode
  onResetBackground: () => void
}) {
  const { t } = useTranslation()

  return (
    <AppearanceGroup
      value="background"
      resetLabel={t("settings.tabs.appearance.resetGroup", {
        group: t("settings.tabs.appearance.groups.background"),
      })}
      onReset={() => {
        setTabAppearance(defaultsOf(backgroundKeys, defaults))
        onResetBackground()
      }}
    >
      {backgroundControls}
      <SettingItem
        label={t("settings.tabs.appearance.backgroundRotation")}
        htmlFor="tab-background-rotation"
      >
        <Select
          value={String(tabAppearance.backgroundRotation)}
          onValueChange={(value) => {
            const rotation = Number(value)
            if (
              rotation === 0 ||
              rotation === 90 ||
              rotation === 180 ||
              rotation === 270
            )
              setTabAppearance({ backgroundRotation: rotation })
          }}
        >
          <SelectTrigger
            id="tab-background-rotation"
            className={`w-full ${settingsControlClassName}`}
          >
            <SelectValue>{tabAppearance.backgroundRotation}°</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {[0, 90, 180, 270].map((angle) => (
              <SelectItem key={angle} value={String(angle)}>
                {angle}°
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingItem>
      {(["backgroundFlipX", "backgroundFlipY"] as const).map((field) => (
        <SettingItem
          key={field}
          label={t(`settings.tabs.appearance.${field}`)}
          htmlFor={`tab-${field}`}
        >
          <Switch
            id={`tab-${field}`}
            aria-label={t(`settings.tabs.appearance.${field}`)}
            checked={tabAppearance[field]}
            onCheckedChange={(checked) =>
              setTabAppearance({ [field]: checked })
            }
            className="justify-self-end"
          />
        </SettingItem>
      ))}
      <SettingItem
        label={t("settings.tabs.appearance.backgroundMode")}
        htmlFor="tab-appearance-background-mode"
      >
        <SelectField
          id="tab-appearance-background-mode"
          value={tabAppearance.backgroundMode}
          options={backgroundModeOptions}
          onChange={(backgroundMode) => setTabAppearance({ backgroundMode })}
        />
      </SettingItem>
      {(tabAppearance.backgroundMode === "solid" ||
        tabAppearance.backgroundMode === "gradient") && (
        <SettingItem
          label={t("settings.tabs.appearance.backgroundColor")}
          htmlFor="tab-appearance-background-color"
        >
          <ColorModeField
            id="tab-appearance-background-color"
            label={t("settings.tabs.appearance.backgroundColor")}
            value={tabAppearance.backgroundColor}
            inheritValue="item"
            inheritLabelKey="settings.tabs.appearance.colorItem"
            onChange={(backgroundColor) =>
              setTabAppearance({ backgroundColor })
            }
          />
        </SettingItem>
      )}
      <SettingItem
        label={t("settings.tabs.appearance.backgroundOpacity")}
        htmlFor="tab-appearance-background-opacity"
      >
        <RangeField
          id="tab-appearance-background-opacity"
          label={t("settings.tabs.appearance.backgroundOpacity")}
          unit="%"
          value={tabAppearance.backgroundOpacity}
          min={0}
          max={100}
          accentColor={color}
          onChange={(backgroundOpacity) =>
            setTabAppearance({ backgroundOpacity })
          }
        />
      </SettingItem>
      {tabAppearance.backgroundMode === "gradient" && (
        <>
          <SettingItem label={t("settings.tabs.appearance.backgroundEndColor")}>
            <ColorPicker
              label={t("settings.tabs.appearance.backgroundEndColor")}
              value={tabAppearance.backgroundEndColor}
              onChange={(backgroundEndColor) =>
                setTabAppearance({ backgroundEndColor })
              }
              className={settingsControlClassName}
            />
          </SettingItem>
          <SettingItem
            label={t("settings.tabs.appearance.gradientAngle")}
            htmlFor="tab-appearance-gradient-angle"
          >
            <RangeField
              id="tab-appearance-gradient-angle"
              label={t("settings.tabs.appearance.gradientAngle")}
              unit="°"
              value={tabAppearance.gradientAngle}
              min={0}
              max={360}
              accentColor={color}
              onChange={(gradientAngle) => setTabAppearance({ gradientAngle })}
            />
          </SettingItem>
        </>
      )}
      <SettingItem
        label={t("settings.tabs.appearance.backgroundBlur")}
        htmlFor="tab-appearance-background-blur"
      >
        <RangeField
          id="tab-appearance-background-blur"
          label={t("settings.tabs.appearance.backgroundBlur")}
          unit="px"
          value={tabAppearance.backgroundBlur}
          min={0}
          max={24}
          accentColor={color}
          onChange={(backgroundBlur) => setTabAppearance({ backgroundBlur })}
        />
      </SettingItem>
    </AppearanceGroup>
  )
}
