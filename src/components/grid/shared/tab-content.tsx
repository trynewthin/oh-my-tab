import type { CSSProperties, ReactNode } from "react"
import type { TabSize } from "@/lib/grid/types"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"
import { tabTextStyle } from "./tab-text-style"

const alignment = { start: "flex-start", center: "center", end: "flex-end" }

export default function TabContent({
  name,
  host,
  size,
  icon: iconContent,
  compact = false,
  appearance: configuredAppearance,
  iconBaseSize = compact
    ? 20
    : size === "small" || size === "square-small"
      ? 28
      : size === "square-large"
        ? 64
        : 48,
}: {
  name: string
  host?: string
  size: TabSize
  icon: ReactNode
  compact?: boolean
  appearance: TabAppearance
  iconBaseSize?: number
}) {
  const appearance =
    size === "square-small"
      ? { ...configuredAppearance, display: "icon" as const }
      : configuredAppearance
  const vertical =
    appearance.direction === "top" || appearance.direction === "bottom"
  const iconFirst =
    appearance.direction === "left" || appearance.direction === "top"
  const iconSize = (iconBaseSize * appearance.iconScale) / 100
  const icon = appearance.display !== "text" && (
    <div
      key="icon"
      data-tab-icon
      className="relative flex min-h-0 min-w-0 shrink-0 items-center justify-center [&>span]:opacity-(--tab-icon-opacity) [&>svg]:opacity-(--tab-icon-opacity)"
      style={
        {
          width: `min(${iconSize}px, 100cqw, 100cqh)`,
          height: `min(${iconSize}px, 100cqw, 100cqh)`,
          "--tab-icon-opacity": appearance.iconOpacity / 100,
          containerType: "size",
        } as CSSProperties
      }
    >
      {iconContent}
    </div>
  )
  const textStyle = tabTextStyle(appearance)
  const textBox: CSSProperties = {
    width: vertical ? "100%" : undefined,
    flexGrow: !vertical && appearance.justify === "between" ? 1 : undefined,
  }
  const text = appearance.display !== "icon" && (
    <span
      key="text"
      className="relative z-10 min-h-0 max-w-full min-w-0 shrink overflow-hidden"
      style={textBox}
    >
      <span data-tab-text style={textStyle}>
        {name}
      </span>
      {host && (
        <span
          data-tab-host
          className="mt-1 block truncate text-left text-xs opacity-65"
          style={{ fontFamily: textStyle.fontFamily, color: textStyle.color }}
        >
          {host}
        </span>
      )}
    </span>
  )
  const content = (
    <div className="h-full w-full min-w-0" style={{ containerType: "size" }}>
      <div
        className="flex h-full w-full min-w-0"
        style={{
          flexDirection: vertical ? "column" : "row",
          justifyContent:
            appearance.justify === "between"
              ? "space-between"
              : alignment[appearance.justify],
          alignItems: alignment[appearance.align],
          gap: appearance.display === "both" ? appearance.gap : 0,
        }}
      >
        {iconFirst ? [icon, text] : [text, icon]}
      </div>
    </div>
  )
  const style: CSSProperties = {
    padding: `calc(${appearance.paddingY}px + var(--ui-tile-border-width)) calc(${appearance.paddingX}px + var(--ui-tile-border-width))`,
  }
  const className =
    "absolute inset-0 z-10 block rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
  return (
    <div className={className} style={style} title={name}>
      {content}
    </div>
  )
}
