import type { ComponentProps, ReactNode } from "react"
import SurfaceScope from "@/components/ui/surface-scope"
import type { UiAppearanceOverrides } from "@/lib/appearance/ui-appearance"
import { cn } from "@/lib/utils"

/** 预览外框属于设置窗的面板，沿用设置窗的面板材质。 */
export function AppearancePreviewFrame({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-appearance-preview
      data-settings-panel
      className={cn(
        "isolate overflow-hidden rounded-(--ui-radius-panel) border",
        className
      )}
      {...props}
    />
  )
}

/** 预览舞台：外框之内是独立的 preview 作用域，可选隔离设置窗材质并套用指定外观。 */
export default function AppearancePreviewStage({
  children,
  isolated = false,
  appearance,
}: {
  children: ReactNode
  isolated?: boolean
  appearance?: UiAppearanceOverrides
}) {
  return (
    <AppearancePreviewFrame aria-hidden="true" inert>
      <SurfaceScope
        surface="preview"
        isolated={isolated}
        {...appearance}
        className="relative mx-auto h-40 max-w-xl text-xs sm:h-48"
      >
        {children}
      </SurfaceScope>
    </AppearancePreviewFrame>
  )
}
