import { Palette } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import SettingSection from "../shared/setting-section"
import BackgroundSettings from "./background-settings"

export default function HomeAppearanceSettings() {
  const { t } = useTranslation()

  return (
    <SettingSection title={t("settings.home.appearance")} icon={<Palette />}>
      <BackgroundSettings />
    </SettingSection>
  )
}
