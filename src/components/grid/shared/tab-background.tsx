import EffectSurface from "@/components/effects/effect-surface"
import type { TabItem } from "@/lib/grid/types"
import type { ComponentProps } from "react"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"
import { useTabStyle } from "./use-tab-style"

export default function TabBackground({
  item,
  perSize = true,
  textureId = item.id,
  textureOffsetY,
  coverage,
  appearance: appearanceOverride,
  effectStyle: effectStyleOverride,
  ...effects
}: Omit<ComponentProps<typeof EffectSurface>, "color" | "textureId"> & {
  item: Pick<TabItem, "id" | "color" | "size" | "texture">
  perSize?: boolean
  textureId?: string
  appearance?: TabAppearance
}) {
  const backgroundType = useHomeSettingsStore((state) => state.backgroundType)
  const {
    appearance: savedAppearance,
    texture,
    coverage: tabEffectCoverage,
  } = useTabStyle(item.size, perSize)
  const requestedCoverage = coverage ?? tabEffectCoverage
  const resolvedCoverage =
    item.size === "square-small"
      ? requestedCoverage > 0
        ? 100
        : 0
      : requestedCoverage
  const appearance = appearanceOverride ?? savedAppearance
  const quarterTurn =
    appearance.backgroundRotation === 90 ||
    appearance.backgroundRotation === 270
  const fill =
    appearance.backgroundColor === "item"
      ? item.color
      : appearance.backgroundColor
  const background =
    appearance.backgroundMode === "transparent"
      ? "transparent"
      : appearance.backgroundMode === "gradient"
        ? `linear-gradient(${appearance.gradientAngle}deg, ${fill}, ${appearance.backgroundEndColor})`
        : appearance.backgroundMode === "solid"
          ? fill
          : backgroundType === "solid"
            ? "var(--card)"
            : "color-mix(in srgb, var(--card) 55%, transparent)"

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      style={{
        backgroundColor: "var(--card)",
      }}
    >
      <div
        data-tab-background-layer="background"
        className="absolute overflow-hidden"
        style={{
          inset: "var(--ui-tile-border-width)",
          borderRadius:
            "max(0px, calc(var(--ui-radius-tile) - var(--ui-tile-border-width)))",
          containerType: "size",
        }}
      >
        <div
          data-tab-background-transform
          className="absolute"
          style={{
            top: "50%",
            left: "50%",
            width: quarterTurn ? "100cqh" : "100%",
            height: quarterTurn ? "100cqw" : "100%",
            transform: `translate(-50%, -50%) scale(${appearance.backgroundFlipX ? -1 : 1}, ${appearance.backgroundFlipY ? -1 : 1}) rotate(${appearance.backgroundRotation}deg)`,
          }}
        >
          {resolvedCoverage > 0 && (
            <EffectSurface
              color={item.color}
              textureId={textureId}
              textureOffsetY={textureOffsetY}
              coverage={resolvedCoverage}
              {...effects}
              effectStyle={effectStyleOverride ?? item.texture ?? texture}
              transparent
            />
          )}
        </div>
      </div>
      <div
        data-tab-background-layer="mask"
        className="absolute inset-0 rounded-[inherit]"
        style={{
          background,
          opacity: appearance.backgroundOpacity / 100,
          backdropFilter: appearance.backgroundBlur
            ? `blur(${appearance.backgroundBlur}px)`
            : undefined,
        }}
      />
    </div>
  )
}
