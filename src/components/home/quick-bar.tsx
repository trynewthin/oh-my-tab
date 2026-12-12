import { Globe } from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { runSystemAction } from "@/application/system-actions"
import { systemActionIcons } from "@/components/ui/system-action-icons"
import { useSystemActionState } from "@/hooks/use-system-action-state"
import TabIcon from "@/components/grid/shared/tab-icon"
import { systemActionRegistry } from "@/lib/system-actions"
import { useHomeGridGeometry } from "@/hooks/use-home-grid-geometry"
import type {
  QuickBarCenter as QuickBarCenterConfig,
  QuickBarConfig,
  QuickBarControl,
} from "@/lib/home"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

/** 快捷栏轨道、两侧滚动区与按钮的共享样式：主页与设置预览共用同一份定义。 */
export const quickBarTrackClassName = "grid w-full grid-cols-3 items-center"
export const quickBarSideClassName =
  "min-w-0 [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
export const quickBarControlClassName =
  "flex shrink-0 items-center justify-center rounded-lg text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function QuickBarGlyph({ control }: { control: QuickBarControl }) {
  const { t } = useTranslation()
  if (control.kind === "site")
    return (
      <TabIcon
        url={control.url}
        className="size-5"
        fallback={<Globe className="size-5" />}
      />
    )
  const Icon = systemActionIcons[control.action]
  return (
    <Icon
      className="size-5"
      aria-label={t(systemActionRegistry[control.action].labelKey)}
    />
  )
}

function SystemQuickControl({
  control,
}: {
  control: Extract<QuickBarControl, { kind: "system" }>
}) {
  const { t } = useTranslation()
  const { disabled, pressed } = useSystemActionState(
    control.action,
    "quick-bar"
  )
  const className = `size-8 disabled:cursor-not-allowed disabled:opacity-50 ${quickBarControlClassName}`
  const label = t(systemActionRegistry[control.action].labelKey)
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      className={className}
      onClick={() => runSystemAction(control.action)}
    >
      <QuickBarGlyph control={control} />
    </button>
  )
}

function QuickControl({ control }: { control: QuickBarControl }) {
  if (control.kind === "system") return <SystemQuickControl control={control} />
  return (
    <a
      href={control.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={control.name}
      title={control.name}
      className={`size-8 ${quickBarControlClassName}`}
    >
      <QuickBarGlyph control={control} />
    </a>
  )
}

export function QuickBarCenter({ center }: { center: QuickBarCenterConfig }) {
  const { i18n } = useTranslation()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (center.kind !== "time") return
    const timer = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(timer)
  }, [center.kind])
  if (center.kind === "none") return <span aria-hidden="true" />
  return (
    <span className="block min-w-0 truncate text-center text-sm font-medium whitespace-nowrap text-foreground">
      {center.kind === "time"
        ? new Intl.DateTimeFormat(i18n.resolvedLanguage, {
            hour: "2-digit",
            minute: "2-digit",
          }).format(now)
        : center.text}
    </span>
  )
}

export function QuickBarTrack({ config }: { config: QuickBarConfig }) {
  const { t } = useTranslation()
  return (
    <div
      data-quick-bar-track
      role="toolbar"
      aria-label={t("shell.home.quickBar")}
      className={`h-8 ${quickBarTrackClassName}`}
    >
      <div className={quickBarSideClassName}>
        <div className="flex w-max min-w-full items-center gap-1">
          {config.left.map((control) => (
            <QuickControl key={control.id} control={control} />
          ))}
        </div>
      </div>
      <QuickBarCenter key={config.center.kind} center={config.center} />
      <div className={quickBarSideClassName}>
        <div className="flex w-max min-w-full items-center justify-end gap-1">
          {config.right.map((control) => (
            <QuickControl key={control.id} control={control} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default function QuickBar() {
  const quickBar = useHomeSettingsStore((state) => state.quickBar)
  const { availableWidth, visualWidth, chromeScale } = useHomeGridGeometry()
  return (
    <div
      className="sticky top-0 z-40 w-full"
      style={{ paddingTop: 8 * chromeScale }}
    >
      <div
        aria-hidden="true"
        className="quick-bar-backdrop pointer-events-none absolute inset-0"
      />
      <div
        className="relative z-10 mx-auto"
        style={{ width: availableWidth > 0 ? visualWidth : undefined }}
      >
        <div style={{ zoom: chromeScale }}>
          <QuickBarTrack config={quickBar} />
        </div>
      </div>
    </div>
  )
}
