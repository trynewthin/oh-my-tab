import MaterialSelect from "./shared/material-select"
import { useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Shuffle } from "@phosphor-icons/react"
import SettingItem from "@/components/settings/shared/setting-item"
import { settingsControlClassName } from "@/components/settings/shared/control-styles"
import { Button } from "@/components/ui/button"
import ColorPicker from "@/components/ui/color-picker"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  componentLabel,
  getComponentDefinition,
  getItemResizeOptions,
} from "@/lib/grid/registry"
import type { GridItem } from "@/lib/grid/types"
import { isUtilityWidget } from "@/lib/widgets/types"
import { randomizeItemColor, updateGridItem } from "@/application/grid/items"
import ItemEditPopover from "./shared/item-edit-popover"
import ActionButtonFields from "./tiles/button-slot/action-button-fields"
import TabFields from "./tiles/bookmark/tab-fields"
import UtilityWidgetFields from "./tiles/utility/utility-widget-fields"
import DotCanvasFields from "./tiles/dot-matrix/dot-canvas-fields"
import EcosystemFields from "./tiles/garden/ecosystem-fields"

const controlClassName = `h-8 rounded-xl ${settingsControlClassName}`

export default function ComponentEditPopover({
  item,
  anchor,
  onClose,
  columns,
  childDialogOpen = false,
}: {
  item: GridItem
  anchor: HTMLElement
  onClose: () => void
  columns: number
  childDialogOpen?: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(item.name)
  const [dialogOpen, setDialogOpen] = useState(false)
  const definition = getComponentDefinition(item.kind)
  const canResize =
    getItemResizeOptions(item).filter((size) => size.width <= columns).length >
    1
  const nameValid = name.trim().length > 0
  const colorLabel = t(
    definition.surface.colorLabelKey ?? "grid.editor.backgroundColor"
  )
  return (
    <ItemEditPopover
      title={t("grid.editor.editTitle", {
        label: componentLabel(item.kind, t),
      })}
      anchor={anchor}
      onClose={onClose}
      dialogOpen={dialogOpen || childDialogOpen}
      initialFocus={definition.showNameInEditor ? nameRef : undefined}
    >
      {definition.showNameInEditor && (
        <SettingItem label={t("grid.editor.name")} htmlFor={`${id}-name`}>
          <Input
            ref={nameRef}
            id={`${id}-name`}
            className={controlClassName}
            maxLength={40}
            value={name}
            aria-invalid={!nameValid}
            onChange={(event) => {
              const value = event.target.value
              setName(value)
              if (value.trim())
                updateGridItem(item.id, (current) => ({
                  ...current,
                  name: value.trim(),
                }))
            }}
          />
        </SettingItem>
      )}
      {definition.showNameInEditor && !nameValid && (
        <p role="status" className="text-xs text-destructive">
          {t("grid.editor.invalidTab")}
        </p>
      )}
      {definition.actions.randomColor && (
        <SettingItem label={colorLabel}>
          <div className="flex min-w-0 items-center gap-2">
            <ColorPicker
              className={`w-auto min-w-0 flex-1 shrink ${controlClassName}`}
              label={colorLabel}
              value={item.color}
              onChange={(color) =>
                updateGridItem(item.id, (current) => ({ ...current, color }))
              }
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={controlClassName}
              aria-label={t("grid.menu.randomColor")}
              onClick={() => randomizeItemColor(item.id)}
            >
              <Shuffle />
            </Button>
          </div>
        </SettingItem>
      )}
      {(item.kind === "tab" ||
        item.kind === "folder" ||
        item.kind === "todo") && (
        <MaterialSelect
          value={item.texture}
          onChange={(texture) =>
            updateGridItem(item.id, (current) => ({ ...current, texture }))
          }
        />
      )}
      {item.kind === "tab" && (
        <TabFields
          item={item}
          onDialogOpenChange={setDialogOpen}
          controlClassName={controlClassName}
        />
      )}
      {item.kind === "button" && <ActionButtonFields item={item} />}
      {isUtilityWidget(item) && <UtilityWidgetFields item={item} />}
      {item.kind === "dot-canvas" && (
        <DotCanvasFields item={item} onDialogOpenChange={setDialogOpen} />
      )}
      {item.kind === "ecosystem" && (
        <EcosystemFields item={item} onDialogOpenChange={setDialogOpen} />
      )}
      {definition.actions.dynamicEffect && (
        <SettingItem
          label={t("grid.menu.dynamicEffect")}
          htmlFor={`${id}-effect`}
        >
          <div className="flex h-8 min-w-0 items-center justify-end">
            <Switch
              id={`${id}-effect`}
              checked={!!item.dynamicEffect}
              onCheckedChange={(dynamicEffect) =>
                updateGridItem(item.id, (current) => ({
                  ...current,
                  dynamicEffect,
                }))
              }
            />
          </div>
        </SettingItem>
      )}
      {canResize && (
        <p className="text-xs text-muted-foreground">
          {t("grid.editor.resizeHint")}
        </p>
      )}
    </ItemEditPopover>
  )
}
