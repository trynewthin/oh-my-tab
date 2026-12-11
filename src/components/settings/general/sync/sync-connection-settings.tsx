import type { ComponentType, ReactNode } from "react"
import { ArrowsClockwise } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import type { RemoteProviderId } from "@/lib/sync/providers"
import type { DataSettingsState } from "../use-data-settings"
import WebdavSettings from "./webdav/webdav-settings"

const connectionSettings: Record<
  RemoteProviderId,
  ComponentType<{ state: DataSettingsState; children: ReactNode }>
> = {
  webdav: WebdavSettings,
}

export default function SyncConnectionSettings({
  state,
  provider,
}: {
  state: DataSettingsState
  provider: RemoteProviderId
}) {
  const { t } = useTranslation()
  const Settings = connectionSettings[provider]
  const {
    busy,
    ready,
    pending,
    syncPlan,
    removeOpen,
    syncIdentity,
    run,
    sync,
  } = state
  return (
    <Settings state={state}>
      <Button
        variant="outline"
        className="min-w-0 gap-1 px-1"
        disabled={
          busy ||
          !ready ||
          !!pending ||
          !!syncPlan ||
          removeOpen ||
          !syncIdentity
        }
        aria-label={t("settings.webdav.syncNow")}
        title={t("settings.webdav.syncNow")}
        onClick={() => void run(sync)}
      >
        <ArrowsClockwise aria-hidden="true" />
        <span className="truncate">{t("settings.webdav.syncNow")}</span>
      </Button>
    </Settings>
  )
}
