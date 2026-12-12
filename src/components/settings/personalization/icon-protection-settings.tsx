import { CircleHalf } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import { iconProtectionEffects } from "@/lib/appearance/icon-protection"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingSection from "../shared/setting-section"
import AppearanceTabs from "./appearance-tabs"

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
