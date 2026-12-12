import { CircleHalf, Heart, Lightning, Star } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import { Switch } from "@/components/ui/switch"
import { colorLuminance } from "@/lib/appearance/icon-color"
import {
  iconEdgeFilter,
  iconProtectionEffects,
} from "@/lib/appearance/icon-protection"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingSection from "../shared/setting-section"
import SettingItem from "../shared/setting-item"
import SettingRange from "../shared/setting-range"
import AppearanceTabs from "./appearance-tabs"

const samples = [
  { Icon: Star, color: "#ffffff", background: "#eef0f4" },
  { Icon: Heart, color: "#fa536b", background: "#ff7d93" },
  { Icon: Lightning, color: "#15161b", background: "#272930" },
]

export default function IconProtectionSettings() {
  const { t } = useTranslation()
  const protection = useHomeSettingsStore((state) => state.iconProtection)
  const update = useHomeSettingsStore((state) => state.setIconProtection)
  const title = t("settings.tabs.protection.title")
  const intensity = t("settings.tabs.protection.intensity")
  return (
    <SettingSection
      title={title}
      icon={<CircleHalf />}
      description={t("settings.tabs.protection.hint")}
      actions={
        <Switch
          aria-label={title}
          className="data-checked:bg-primary"
          checked={protection.enabled}
          onCheckedChange={(enabled) => update({ enabled })}
        />
      }
    >
      <SettingItem label={t("settings.tabs.protection.preview")}>
        <div
          className="flex gap-2"
          aria-hidden="true"
          data-icon-protection-preview
        >
          {samples.map(({ Icon, color, background }) => (
            <div
              key={color}
              className="flex h-12 min-w-0 flex-1 items-center justify-center rounded-(--ui-radius-control)"
              style={{ background }}
            >
              <span className="[container-type:size] size-7">
                <Icon
                  weight="fill"
                  className="size-full"
                  style={{
                    color,
                    filter: iconEdgeFilter(
                      colorLuminance(color),
                      { color: background, themed: false },
                      protection
                    ),
                  }}
                />
              </span>
            </div>
          ))}
        </div>
      </SettingItem>
      {protection.enabled && (
        <>
          <AppearanceTabs
            label={t("settings.tabs.protection.effect")}
            options={iconProtectionEffects}
            value={protection.effect}
            onChange={(effect) => update({ effect })}
            getOptionLabel={(effect) => t(`settings.tabs.protection.${effect}`)}
          />
          <SettingItem label={intensity} htmlFor="icon-protection-intensity">
            <SettingRange
              id="icon-protection-intensity"
              label={intensity}
              min={1}
              max={100}
              unit="%"
              value={protection.intensity}
              onChange={(value) => update({ intensity: value })}
            />
          </SettingItem>
        </>
      )}
    </SettingSection>
  )
}
