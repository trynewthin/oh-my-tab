import { useBookmarkIcon } from "@/hooks/use-bookmark-icon"
import type { HomeMaterial } from "@/lib/material/registry"
import MaterialSelect from "@/components/grid/shared/material-select"
import { toast } from "@/stores/toast-store"
import { useState } from "react"
import SettingItem from "@/components/settings/shared/setting-item"
import ColorPicker from "@/components/ui/color-picker"
import { Input } from "@/components/ui/input"
import { saveItem } from "@/application/grid/items"
import { normalizeTabUrl, type TabItem } from "@/lib/grid/types"
import {
  componentDefaultName,
  componentLabel,
  getComponentDefinition,
  getComponentSize,
  getComponentSizeOptions,
  isComponentSize,
  type GridItemSize,
} from "@/lib/grid/registry"
import { configureComponent } from "@/lib/grid/factory"
import { useTranslation } from "react-i18next"
import ComponentCreateFrame from "@/components/grid/shared/component-create-frame"
import TabBackground from "@/components/grid/shared/tab-background"
import TabUI from "./tab-ui"
import TabSurface from "@/components/grid/shared/tab-surface"
import TabIconControls from "./tab-icon-controls"

export default function TabCreateDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [id] = useState(() => crypto.randomUUID())
  const definition = getComponentDefinition("tab")
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [size, setSize] = useState<GridItemSize>(definition.defaultSize)
  const [texture, setTexture] = useState<HomeMaterial>()
  const [manualColor, setManualColor] = useState<string>()
  const [icon, setIcon] = useState<string | undefined>()
  const normalized = normalizeTabUrl(url)
  const sample = useBookmarkIcon(normalized ?? "", icon, "preview")
  const automaticColor = sample?.color ?? definition.defaultColor
  const color = manualColor ?? automaticColor
  const sizeOptions = getComponentSizeOptions("tab", "editor")
  const current = getComponentSize("tab", size) ?? definition.sizes[0]
  const resolvedSize = (
    isComponentSize("tab", size) ? size : definition.defaultSize
  ) as TabItem["size"]
  const previewName = name.trim() || componentDefaultName("tab", t)
  const preview: TabItem = {
    id,
    kind: "tab",
    name: previewName,
    url: "",
    size: resolvedSize,
    texture,
    color,
    icon: icon ?? sample?.src ?? undefined,
    dynamicEffect: false,
  }

  function save() {
    const resolvedName = name.trim()
    if (!resolvedName || !normalized) {
      toast(t("grid.editor.invalidTab"), "error")
      return
    }
    saveItem(
      configureComponent({
        id,
        kind: "tab",
        name: resolvedName,
        size: resolvedSize,
        texture,
        color,
        url: normalized,
        icon,
      })
    )
    onSaved()
  }

  return (
    <ComponentCreateFrame
      kind="tab"
      title={t("grid.editor.configTitle", { label: componentLabel("tab", t) })}
      description={t("grid.editor.descriptionWithName")}
      width={current.width}
      height={current.height}
      preview={
        <TabSurface size={preview.size} showShadow>
          <TabBackground item={preview} />
          <TabUI item={preview} preview previewUrl={normalized ?? ""} />
        </TabSurface>
      }
      sizeOptions={sizeOptions}
      size={size}
      onSizeChange={(value) => {
        if (isComponentSize("tab", value)) setSize(value)
      }}
      submitLabel={t("grid.editor.confirmAdd")}
      onSubmit={save}
      onClose={onClose}
    >
      <SettingItem label={t("grid.editor.name")} htmlFor="tab-editor-name">
        <Input
          id="tab-editor-name"
          autoFocus
          required
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </SettingItem>
      <SettingItem label={t("grid.editor.url")} htmlFor="tab-editor-url">
        <Input
          id="tab-editor-url"
          required
          placeholder="https://example.com"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </SettingItem>
      <SettingItem label={t("grid.editor.backgroundColor")}>
        <ColorPicker
          label={t("grid.editor.backgroundColor")}
          value={color}
          onChange={setManualColor}
          onManualStart={() => setManualColor(color)}
          automatic={{
            label: t("grid.editor.matchIcon"),
            selected: manualColor === undefined,
            swatch: automaticColor,
            onSelect: () => setManualColor(undefined),
          }}
        />
      </SettingItem>
      <MaterialSelect value={texture} onChange={setTexture} />
      <TabIconControls url={url} icon={icon} onIconChange={setIcon} />
    </ComponentCreateFrame>
  )
}
