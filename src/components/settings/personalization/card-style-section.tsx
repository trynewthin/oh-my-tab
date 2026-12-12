import type { ReactNode } from "react"
import { ApplicationHeaderActions } from "@/components/app-window/app-sidebar-layout"
import SettingSection from "../shared/setting-section"
import SettingInfo from "../shared/setting-info"
import AppearanceResetButton from "./appearance-reset-button"

export default function CardStyleSection({
  title,
  description,
  icon,
  resetLabel,
  onReset,
  children,
}: {
  title: string
  description?: ReactNode
  icon: ReactNode
  resetLabel: string
  onReset: () => void
  children: ReactNode
}) {
  return (
    <SettingSection
      title={title}
      icon={icon}
      description={description}
      headerClassName="hidden sm:flex"
      actions={
        <ApplicationHeaderActions>
          {description && (
            <span className="sm:hidden">
              <SettingInfo label={title}>{description}</SettingInfo>
            </span>
          )}
          <AppearanceResetButton
            headerAction
            label={resetLabel}
            onReset={onReset}
          />
        </ApplicationHeaderActions>
      }
    >
      {children}
    </SettingSection>
  )
}
