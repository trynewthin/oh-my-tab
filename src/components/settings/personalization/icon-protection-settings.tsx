import { CircleHalf } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import TabIcon from "@/components/grid/shared/tab-icon"
import { iconProtectionEffects } from "@/lib/appearance/icon-protection"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingSection from "../shared/setting-section"
import SettingItem from "../shared/setting-item"
import AppearanceTabs from "./appearance-tabs"

const samples = [
  {
    path: "M16 1 21 11 32 13 24 21 26 32 16 26 6 32 8 21 0 13 11 11Z",
    color: "#fff",
    background: "#dfe3ed",
    accent: "#a3afcc",
  },
  {
    path: "M16 30 3 17C-6 6 9 -3 16 7 23 -3 38 6 29 17Z",
    color: "#ef3d66",
    background: "#ff8b9f",
    accent: "#ec466c",
  },
  {
    path: "M19 0 3 18 14 18 11 32 29 12 18 12Z",
    color: "#111622",
    background: "#293244",
    accent: "#536381",
  },
].map(({ path, color, ...sample }) => ({
  ...sample,
  src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32"><path fill="${color}" d="${path}"/></svg>`)}`,
}))

export default function IconProtectionSettings() {
  const { t } = useTranslation()
  const effect = useHomeSettingsStore((state) => state.iconProtection)
  const setEffect = useHomeSettingsStore((state) => state.setIconProtection)
  return (
    <SettingSection
      title={t("settings.tabs.protection.title")}
      icon={<CircleHalf />}
      description={t("settings.tabs.protection.hint")}
    >
      <SettingItem label={t("settings.tabs.protection.preview")}>
        <div
          className="flex gap-2"
          aria-hidden="true"
          data-icon-protection-preview
        >
          {samples.map(({ src, background, accent }) => (
            <div
              key={background}
              className="flex h-14 min-w-0 flex-1 items-center justify-center rounded-(--ui-radius-control) [clip-path:inset(0_round_var(--ui-radius-control))]"
              style={{
                background: `repeating-linear-gradient(125deg, ${background} 0 4px, ${accent} 4px 6px)`,
              }}
            >
              <div className="[container-type:size] relative size-7">
                <TabIcon
                  url=""
                  className="size-full"
                  src={src}
                  background={{
                    color: background,
                    endColor: accent,
                    themed: false,
                    textured: true,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </SettingItem>
      <AppearanceTabs
        label={t("settings.tabs.protection.effect")}
        options={iconProtectionEffects}
        value={effect}
        onChange={setEffect}
        getOptionLabel={(value) => t(`settings.tabs.protection.${value}`)}
      />
    </SettingSection>
  )
}
