import type { ReactNode } from "react"
import type { CardScope } from "@/lib/appearance/card-frame"
import type { TabSize } from "@/lib/grid/types"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"
import { useCardFrame, cardFrameAttributes } from "./use-card-frame"
import "./tab-surface.css"

export default function TabSurface({
  children,
  appearance: appearanceOverride,
  size,
  scope,
  shadowSize,
  showShadow = false,
}: {
  children: ReactNode
  appearance?: TabAppearance
  size?: TabSize
  scope?: CardScope
  shadowSize?: TabSize
  showShadow?: boolean
}) {
  const frame = useCardFrame(scope ?? size)
  const shadow = showShadow
    ? (appearanceOverride?.shadow ?? frame?.shadow)
    : undefined
  return (
    <div
      data-tab-surface
      {...cardFrameAttributes(frame)}
      data-tab-shadow={shadow}
      data-tab-shadow-size={showShadow ? (shadowSize ?? size) : undefined}
      className="absolute inset-0 isolate rounded-(--ui-radius-tile)"
    >
      <div
        className="absolute inset-0 rounded-[inherit]"
        // Clip material and content via border-box so Chromium preserves both
        // corner-shape: squircle and masked backdrop-filter icon blur.
        style={{
          contain: "size layout",
          clipPath: "border-box",
        }}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        data-tab-border
        className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
        style={{
          borderStyle: "solid",
          borderWidth: "var(--ui-tile-border-width)",
          borderColor: "var(--ui-border-tile)",
        }}
      />
    </div>
  )
}
