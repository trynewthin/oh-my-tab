import { useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import SettingItem from "@/components/settings/shared/setting-item"
import { Input } from "@/components/ui/input"
import { normalizeTabUrl, type TabEntry } from "@/lib/grid/types"
import { updateFolderTab } from "@/application/grid/folders"
import ItemEditPopover from "@/components/grid/shared/item-edit-popover"
import TabIconControls from "@/components/grid/tiles/bookmark/tab-icon-controls"

export default function FolderTabEditPopover({
  folderId,
  tab,
  anchor,
  onClose,
}: {
  folderId: string
  tab: TabEntry
  anchor: HTMLElement
  onClose: () => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(tab.name)
  const [url, setUrl] = useState(tab.url)
  const [dialogOpen, setDialogOpen] = useState(false)
  const valid = name.trim().length > 0 && normalizeTabUrl(url) !== null
  return (
    <ItemEditPopover
      title={t("grid.folder.editTabTitle")}
      anchor={anchor}
      onClose={onClose}
      dialogOpen={dialogOpen}
      initialFocus={nameRef}
      layer={80}
    >
      <SettingItem label={t("grid.folder.name")} htmlFor={`${id}-name`}>
        <Input
          ref={nameRef}
          id={`${id}-name`}
          maxLength={40}
          value={name}
          aria-invalid={!name.trim()}
          onChange={(event) => {
            setName(event.target.value)
            if (event.target.value.trim())
              updateFolderTab(folderId, tab.id, {
                name: event.target.value.trim(),
              })
          }}
        />
      </SettingItem>
      <SettingItem label={t("grid.folder.url")} htmlFor={`${id}-url`}>
        <Input
          id={`${id}-url`}
          value={url}
          aria-invalid={!normalizeTabUrl(url)}
          onChange={(event) => {
            setUrl(event.target.value)
            const next = normalizeTabUrl(event.target.value)
            if (next) updateFolderTab(folderId, tab.id, { url: next })
          }}
        />
      </SettingItem>
      {!valid && (
        <p role="status" className="text-xs text-destructive">
          {t("grid.folder.invalidTab")}
        </p>
      )}
      <TabIconControls
        url={url}
        icon={tab.icon}
        onIconChange={(icon) => updateFolderTab(folderId, tab.id, { icon })}
        onDialogOpenChange={setDialogOpen}
        alertClassName="z-[100]"
        alertOverlayClassName="z-[100]"
      />
    </ItemEditPopover>
  )
}
