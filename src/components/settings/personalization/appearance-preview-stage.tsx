import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react"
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
  fitTiles = false,
  tileWidth = 576,
  tileHeight = 192,
  isolated = false,
  appearance,
}: {
  children: ReactNode
  fitTiles?: boolean
  tileWidth?: number
  tileHeight?: number
  isolated?: boolean
  appearance?: UiAppearanceOverrides
}) {
  const samples = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const group = samples.current
    const stage = group?.parentElement
    if (!group || !stage) return
    const fit = () => {
      group.style.scale = String(
        Math.min(
          1,
          stage.clientWidth / group.offsetWidth,
          stage.clientHeight / group.offsetHeight
        )
      )
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(stage)
    observer.observe(group)
    return () => observer.disconnect()
  }, [fitTiles])
  return (
    <AppearancePreviewFrame
      aria-hidden="true"
      inert
      className={fitTiles ? "shrink-0" : undefined}
    >
      <SurfaceScope
        surface="preview"
        isolated={isolated}
        {...appearance}
        className={cn(
          "relative mx-auto max-w-xl text-xs",
          fitTiles
            ? "h-[min(30svh,10rem)] sm:h-[min(30svh,12rem)]"
            : "h-40 sm:h-48"
        )}
      >
        {fitTiles ? (
          <div
            ref={samples}
            className="absolute top-1/2 left-1/2 -translate-1/2"
            style={{ width: tileWidth, height: tileHeight }}
          >
            {children}
          </div>
        ) : (
          children
        )}
      </SurfaceScope>
    </AppearancePreviewFrame>
  )
}
