import type { ReactNode } from "react"
import type { TabSize } from "@/lib/grid/types"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"
import { useCardFrame, cardFrameAttributes } from "./use-card-frame"
import "./tab-surface.css"

export default function TabSurface({
  children,
  appearance: appearanceOverride,
  size,
  showShadow = false,
}: {
  children: ReactNode
  appearance?: TabAppearance
  size?: TabSize
  showShadow?: boolean
}) {
  const frame = useCardFrame(size)
  const shadow = showShadow
    ? (appearanceOverride?.shadow ?? frame?.shadow)
    : undefined
  return (
    <div
      data-tab-surface
      {...cardFrameAttributes(frame)}
      data-tab-shadow={shadow}
      data-tab-shadow-size={showShadow ? size : undefined}
      className="absolute inset-0 isolate rounded-(--ui-radius-tile)"
    >
      <div
        className="absolute inset-0 rounded-[inherit]"
        // Clip both the material and content once. Nested rounded overflow
        // clips can make Chromium apply a masked backdrop blur as a rectangle.
        style={{
          contain: "size layout",
          clipPath: "inset(0 round var(--ui-radius-tile))",
        }}
      >
        {children}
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
    </div>
  )
}
