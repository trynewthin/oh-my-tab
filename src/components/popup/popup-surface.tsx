import type { ReactNode } from "react"
import EffectSurface from "@/components/effects/effect-surface"
import SurfaceScope from "@/components/ui/surface-scope"
import { useGlobalUiAppearance } from "@/components/ui/surface-scope-context"
import { appEnvironment } from "@/lib/app-environment"
import { defaultPopupAppearance } from "@/lib/appearance/popup-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { cn } from "@/lib/utils"

export default function PopupSurface({
  children,
  loading = false,
  preview = false,
}: {
  children?: ReactNode
  loading?: boolean
  preview?: boolean
}) {
  const savedAppearance = useHomeSettingsStore((state) => state.popupAppearance)
  const color = useHomeSettingsStore((state) => state.color)
  const tabTexture = useHomeSettingsStore((state) => state.tabTexture)
  const globalAppearance = useGlobalUiAppearance()
  const appearance =
    preview || appEnvironment.hasToolbarPopup
      ? savedAppearance
      : defaultPopupAppearance
  const effect =
    appearance.effect === "inherit" ? tabTexture : appearance.effect
  const Surface = preview ? "div" : "main"

  return (
    // 预览嵌在设置窗中：隔离设置窗的控件材质与覆写外观，按真实 Popup 的全局外观渲染。
    <SurfaceScope
      surface="popup"
      isolated={preview}
      {...(preview ? globalAppearance : undefined)}
      className={cn(
        "relative isolate min-h-28 overflow-hidden bg-background",
        preview &&
          "mx-auto max-w-full rounded-(--ui-radius-panel) shadow-(--ui-shadow-panel)"
      )}
      style={{ width: appearance.width, padding: appearance.padding }}
      aria-busy={loading}
      render={(host) => <Surface {...host} />}
    >
      {effect !== "none" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <EffectSurface
            scope="settings"
            color={appearance.color ?? color}
            effectStyle={effect}
            textureId="popup-background"
            animated={appearance.animated}
            entrance={appearance.animated && !preview}
          />
        </div>
      )}
      {children}
    </SurfaceScope>
  )
}
