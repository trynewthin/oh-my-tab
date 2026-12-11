import { cn } from "cn"
import {
  useCallback,
  useContext,
  type CSSProperties,
  type ReactNode,
} from "react"
import {
  AppWindowExpansionContext,
  type AppWindowPhase,
} from "@/components/app-window/app-window-expansion"
import {
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import type { AppId } from "@/lib/apps/ids"
import SurfaceScope from "@/components/ui/surface-scope"
import type { SurfaceOverrides } from "@/lib/appearance/surface-scope"
import "./app-window-frame.css"

export default function AppWindowFrame({
  id,
  title,
  description,
  className,
  style,
  phase = "ready",
  background,
  surface,
  children,
}: {
  id: AppId
  title: string
  description?: string
  className?: string
  style?: CSSProperties
  phase?: AppWindowPhase
  background?: ReactNode
  /** 窗口作用域外观：圆角、边框、阴影、面板与控件材质等。 */
  surface?: SurfaceOverrides
  children: ReactNode
}) {
  const registerPopup = useContext(AppWindowExpansionContext)
  const connectPopup = useCallback(
    (popup: HTMLDivElement | null) => {
      if (popup) registerPopup?.(popup, phase)
    },
    [phase, registerPopup]
  )

  return (
    <SurfaceScope
      surface="window"
      {...surface}
      style={style}
      render={(host) => (
        <DialogContent
          {...host}
          ref={connectPopup}
          data-app-window={id}
          showCloseButton={false}
          inPortal
          className={cn("isolate gap-0 overflow-hidden p-0", className)}
          onAnimationEnd={(event) => {
            if (
              event.target === event.currentTarget &&
              event.animationName === "app-window-expand"
            )
              event.currentTarget.dataset.appWindowExpansion = "done"
          }}
        />
      )}
    >
      <DialogTitle className="sr-only">{title}</DialogTitle>
      {description && (
        <DialogDescription className="sr-only">{description}</DialogDescription>
      )}
      {background && (
        <div
          aria-hidden="true"
          inert
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
        >
          {background}
        </div>
      )}
      <div
        data-app-window-content
        className="relative z-10 flex min-h-0 min-w-0 flex-col"
      >
        {children}
      </div>
    </SurfaceScope>
  )
}
