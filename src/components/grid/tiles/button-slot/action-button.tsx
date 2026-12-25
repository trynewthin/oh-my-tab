import { useTranslation } from "react-i18next"

import { runSystemAction } from "@/application/system-actions"
import { systemActionRegistry } from "@/lib/system-actions"
import type { ButtonItem } from "@/lib/grid/types"
import { systemActionIcons } from "@/components/ui/system-action-icons"
import { useSystemActionState } from "@/hooks/use-system-action-state"
import TabSurface from "@/components/grid/shared/tab-surface"
import TabBackground from "@/components/grid/shared/tab-background"
import TabContent from "@/components/grid/shared/tab-content"
import { useTabAppearance } from "@/components/grid/shared/use-tab-style"

export default function ActionButton({
  item,
  preview = false,
}: {
  item: ButtonItem
  preview?: boolean
}) {
  const { t } = useTranslation()
  const Icon = systemActionIcons[item.action]
  const action = t(systemActionRegistry[item.action].labelKey)
  const { disabled, pressed } = useSystemActionState(item.action, "grid-button")
  const appearance = useTabAppearance("square-small")
  const content = (
    <TabSurface scope="component" shadowSize="square-small" showShadow>
      <TabBackground
        perSize={false}
        item={{ id: item.id, color: item.color, size: "square-small" }}
        animated={!!item.dynamicEffect}
        entrance={!preview}
      />
      <TabContent
        name={action}
        size="square-small"
        appearance={appearance}
        icon={<Icon className="h-full w-full text-foreground" />}
      />
    </TabSurface>
  )

  if (preview)
    return (
      <div
        aria-label={action}
        className="relative flex size-full items-center justify-center rounded-[inherit]"
      >
        {content}
      </div>
    )

  return (
    <button
      type="button"
      aria-label={action}
      title={action}
      aria-pressed={pressed}
      disabled={disabled}
      className="relative flex size-full items-center justify-center rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      onClick={(event) => {
        event.stopPropagation()
        runSystemAction(item.action)
      }}
    >
      {content}
    </button>
  )
}
