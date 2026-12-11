import type { ReactElement } from "react"
import { useTranslation } from "react-i18next"
import { runSystemAction } from "@/application/system-actions"
import { systemActionIcons } from "@/components/ui/system-action-icons"
import { useSystemActionState } from "@/hooks/use-system-action-state"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  systemActionIdsFor,
  systemActionRegistry,
  type SystemActionId,
} from "@/lib/system-actions"

const contextMenuActions = systemActionIdsFor("context-menu")

function HomeContextMenuAction({ action }: { action: SystemActionId }) {
  const { t } = useTranslation()
  const { disabled } = useSystemActionState(action, "context-menu")
  const Icon = systemActionIcons[action]
  return (
    <ContextMenuItem
      disabled={disabled}
      onClick={() => runSystemAction(action)}
    >
      <Icon />
      {t(systemActionRegistry[action].labelKey)}
    </ContextMenuItem>
  )
}

export default function HomeContextMenu({
  children,
}: {
  children: ReactElement
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={children}
        onContextMenuCapture={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest('input, textarea, [contenteditable="true"]') &&
            event.target.closest('[data-slot="context-menu-trigger"]') ===
              event.currentTarget
          )
            event.stopPropagation()
        }}
      />
      <ContextMenuContent>
        {contextMenuActions.map((action) => (
          <HomeContextMenuAction key={action} action={action} />
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
}
