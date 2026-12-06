import { PencilSimple, Plus, Trash } from "@phosphor-icons/react"
import { type DragEvent, useState } from "react"
import { useTranslation } from "react-i18next"

import {
  QuickBarCenter,
  QuickBarGlyph,
  quickBarControlClassName,
  quickBarSideClassName,
  quickBarTrackClassName,
} from "@/components/home/quick-bar"
import SurfaceScope from "@/components/ui/surface-scope"
import { useGlobalUiAppearance } from "@/components/ui/surface-scope-context"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { systemActionRegistry } from "@/lib/system-actions"
import {
  MAX_QUICK_CONTROLS_PER_SIDE,
  type QuickBarControl,
  type QuickBarSide,
} from "@/lib/quick-bar"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { QuickBarSideEditor, SiteFields } from "./quick-bar-pane"

function PreviewControl({
  control,
  onEdit,
  onRemove,
}: {
  control: QuickBarControl
  onEdit: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const name =
    control.kind === "site"
      ? control.name
      : t(systemActionRegistry[control.action].labelKey)
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <button
            type="button"
            draggable
            data-quick-control-id={control.id}
            aria-label={name}
            title={name}
            className={`size-7 cursor-grab active:cursor-grabbing ${quickBarControlClassName}`}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move"
              event.dataTransfer.setData("text/plain", control.id)
            }}
          >
            <QuickBarGlyph control={control} />
          </button>
        }
      />
      <ContextMenuContent>
        {control.kind === "site" && (
          <ContextMenuItem onClick={onEdit}>
            <PencilSimple />
            {t("grid.menu.edit")}
          </ContextMenuItem>
        )}
        <ContextMenuItem variant="destructive" onClick={onRemove}>
          <Trash />
          {t("settings.home.quickBarRemove", { name })}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

function PreviewSide({
  side,
  controls,
  onEdit,
  onAdd,
}: {
  side: QuickBarSide
  controls: QuickBarControl[]
  onEdit: (control: Extract<QuickBarControl, { kind: "site" }>) => void
  onAdd: (side: QuickBarSide) => void
}) {
  const place = useHomeSettingsStore((state) => state.placeQuickControl)
  const { t } = useTranslation()
  const label = t(
    side === "left"
      ? "settings.home.quickBarLeft"
      : "settings.home.quickBarRight"
  )
  const addButton = (
    <button
      type="button"
      aria-label={t("settings.home.quickBarAddToSide", { name: label })}
      title={t("settings.home.quickBarAddToSide", { name: label })}
      className={`size-7 text-muted-foreground hover:text-foreground disabled:opacity-40 ${quickBarControlClassName}`}
      disabled={controls.length >= MAX_QUICK_CONTROLS_PER_SIDE}
      onClick={() => onAdd(side)}
    >
      <Plus className="size-4" />
    </button>
  )
  const remove = useHomeSettingsStore((state) => state.removeQuickControl)
  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const id = event.dataTransfer.getData("text/plain")
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        "[data-quick-control-id]"
      )
    )
    const before = buttons.findIndex((button) => {
      const bounds = button.getBoundingClientRect()
      return event.clientX < bounds.left + bounds.width / 2
    })
    place(id, side, before < 0 ? buttons.length : before)
  }
  return (
    <div
      data-quick-bar-side={side}
      className={quickBarSideClassName}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = "move"
      }}
      onDrop={drop}
    >
      <div
        className={`flex w-max min-w-full items-center gap-1 ${side === "right" ? "justify-end" : ""}`}
      >
        {side === "right" && addButton}
        {controls.map((control) => (
          <PreviewControl
            key={control.id}
            control={control}
            onEdit={() => {
              if (control.kind === "site") onEdit(control)
            }}
            onRemove={() => remove(control.id)}
          />
        ))}
        {side === "left" && addButton}
      </div>
    </div>
  )
}

export default function QuickBarPreview() {
  const { t } = useTranslation()
  const appearance = useGlobalUiAppearance()
  const quickBar = useHomeSettingsStore((state) => state.quickBar)
  const updateSite = useHomeSettingsStore(
    (state) => state.updateQuickSiteControl
  )
  const [editing, setEditing] = useState<
    Extract<QuickBarControl, { kind: "site" }> | undefined
  >()
  const [addingSide, setAddingSide] = useState<QuickBarSide | null>(null)

  return (
    <div className="mx-auto flex h-full max-w-xl items-center px-3 sm:px-5">
      {/* 预览轨道隔离设置窗的控件材质；编辑对话框仍属于设置窗，放在作用域之外。 */}
      <SurfaceScope
        surface="preview"
        isolated
        {...appearance}
        data-quick-bar-preview
        role="group"
        aria-label={t("settings.home.quickBarPreview")}
        className={`h-9 rounded-(--ui-radius-control) border border-ui-border-control bg-card px-2 ${quickBarTrackClassName}`}
      >
        <PreviewSide
          side="left"
          controls={quickBar.left}
          onEdit={setEditing}
          onAdd={setAddingSide}
        />
        <QuickBarCenter key={quickBar.center.kind} center={quickBar.center} />
        <PreviewSide
          side="right"
          controls={quickBar.right}
          onEdit={setEditing}
          onAdd={setAddingSide}
        />
      </SurfaceScope>
      <Dialog
        open={addingSide !== null}
        onOpenChange={(open) => !open && setAddingSide(null)}
      >
        <DialogContent className="sm:max-w-md">
          {addingSide && (
            <QuickBarSideEditor
              side={addingSide}
              onAdded={() => setAddingSide(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(undefined)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t("settings.home.quickBarEdit", { name: editing?.name ?? "" })}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <SiteFields
              key={editing.id}
              initial={editing}
              onSave={(name, url) => {
                const saved = updateSite(editing.id, name, url)
                if (saved) setEditing(undefined)
                return saved
              }}
              onCancel={() => setEditing(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
