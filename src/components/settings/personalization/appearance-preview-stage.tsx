import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react"
import SurfaceScope from "@/components/ui/surface-scope"
import type { UiAppearanceOverrides } from "@/lib/appearance/ui-appearance"
import { cn } from "@/lib/utils"
import type { TabSize } from "@/lib/grid/types"
import "./card-preview.css"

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
  scene,
  isolated = false,
  materialStage = false,
  appearance,
}: {
  children: ReactNode
  scene?: TabSize | "general" | "folders"
  isolated?: boolean
  materialStage?: boolean
  appearance?: UiAppearanceOverrides
}) {
  const samples = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const group = samples.current
    const stage = group?.parentElement
    if (!group || !stage) return
    const fit = () => {
      if (!stage.clientWidth || !stage.clientHeight) return
      // Allow the composition to narrow before scaling it down on phones.
      const scale = Math.min(stage.clientWidth / 520, stage.clientHeight / 240)
      const width = Math.min(760, stage.clientWidth / scale)
      group.style.width = `${width}px`
      group.style.scale = String(scale)
      group.style.setProperty("--spread", String(Math.min(1, width / 700)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [scene])
  return (
    <AppearancePreviewFrame
      aria-hidden="true"
      inert
      className={scene ? "shrink-0" : undefined}
    >
      <SurfaceScope
        surface="preview"
        isolated={isolated}
        data-material-preview-stage={materialStage ? "" : undefined}
        {...appearance}
        className={cn(
          "relative mx-auto text-xs",
          scene
            ? "h-[min(32svh,11rem)] sm:h-[min(32svh,15rem)]"
            : "h-40 max-w-xl sm:h-48"
        )}
      >
        {scene ? (
          <div
            ref={samples}
            data-card-scene={scene}
            className="absolute top-1/2 left-1/2 h-[240px] -translate-1/2"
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
