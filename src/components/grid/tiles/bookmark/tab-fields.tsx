import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import SettingItem from "@/components/settings/shared/setting-item"
import { Input } from "@/components/ui/input"
import { normalizeTabUrl, type TabItem } from "@/lib/grid/types"
import { updateGridItem } from "@/application/widget-actions"
import TabIconControls from "./tab-icon-controls"

export default function TabFields({
  item,
  onDialogOpenChange,
  controlClassName,
}: {
  controlClassName: string
  item: TabItem
  onDialogOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const [url, setUrl] = useState(item.url)
  const normalized = normalizeTabUrl(url)
  return (
    <>
      <SettingItem label={t("grid.editor.url")} htmlFor={id}>
        <Input
          id={id}
          className={controlClassName}
          placeholder="https://example.com"
          value={url}
          aria-invalid={!normalized}
          onChange={(event) => {
            const value = event.target.value
            setUrl(value)
            const next = normalizeTabUrl(value)
            if (next)
              updateGridItem(item.id, (current) =>
                current.kind === "tab" ? { ...current, url: next } : current
              )
          }}
        />
      </SettingItem>
      {!normalized && (
        <p role="status" className="text-xs text-destructive">
          {t("grid.editor.invalidTab")}
        </p>
      )}
      <TabIconControls
        url={url}
        icon={item.icon}
        onIconChange={(icon) =>
          updateGridItem(item.id, (current) =>
            current.kind === "tab" ? { ...current, icon } : current
          )
        }
        onDialogOpenChange={onDialogOpenChange}
        controlClassName={controlClassName}
      />
    </>
  )
}
