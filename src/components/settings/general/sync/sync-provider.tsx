import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useTranslation } from "react-i18next"
import SettingItem from "../../shared/setting-item"
import {
  isSyncProviderId,
  SYNC_PROVIDERS,
  type SyncProviderId,
} from "@/lib/sync/providers"
import type { Pending } from "../data-settings-types"

export default function SyncProviderSelect({
  provider,
  busy,
  ready,
  pending,
  onSelect,
}: {
  provider: SyncProviderId
  busy: boolean
  ready: boolean
  pending: Pending | null
  onSelect: (provider: SyncProviderId) => Promise<void>
}) {
  const { t } = useTranslation()
  const options = SYNC_PROVIDERS.map((item) => ({
    id: item.id,
    label: item.remote ? item.label : t("settings.sync.off"),
  }))
  return (
    <SettingItem
      label={t("settings.sync.label")}
      htmlFor="sync-provider"
      labelId="sync-settings-title"
    >
      <Select
        value={provider}
        disabled={busy || !!pending || !ready}
        onValueChange={(value) => {
          if (!isSyncProviderId(value)) return
          void onSelect(value)
        }}
      >
        <SelectTrigger id="sync-provider" className="w-full">
          <SelectValue>
            {options.find((item) => item.id === provider)?.label}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map(({ id, label }) => (
            <SelectItem key={id} value={id}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingItem>
  )
}
