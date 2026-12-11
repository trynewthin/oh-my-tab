import { useId } from "react"
import { useTranslation } from "react-i18next"
import SettingItem from "@/components/settings/shared/setting-item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  isSystemActionOnSurface,
  systemActionIdsFor,
  systemActionRegistry,
} from "@/lib/system-actions"
import type { GridItem } from "@/lib/grid/types"
import { updateGridItem } from "@/application/widget-actions"

export default function ActionButtonFields({
  item,
}: {
  item: Extract<GridItem, { kind: "button" }>
}) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <SettingItem label={t("grid.editor.buttonAction")} htmlFor={`${id}-action`}>
      <Select
        value={item.action}
        onValueChange={(action) => {
          if (isSystemActionOnSurface(action, "grid-button"))
            updateGridItem(item.id, (current) =>
              current.kind === "button" ? { ...current, action } : current
            )
        }}
      >
        <SelectTrigger id={`${id}-action`} className="w-full">
          <SelectValue>
            {t(systemActionRegistry[item.action].labelKey)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {systemActionIdsFor("grid-button").map((action) => (
            <SelectItem key={action} value={action}>
              {t(systemActionRegistry[action].labelKey)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingItem>
  )
}
