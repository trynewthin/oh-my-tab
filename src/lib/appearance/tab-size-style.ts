import { cardFrameOverridesSchema } from "@/lib/appearance/card-frame"
import { z } from "zod"
import { isSquareTabSize, type TabSize } from "@/lib/grid/types"
import { homeMaterialSchema, type HomeMaterial } from "@/lib/material/registry"
import type { TabAppearance } from "./tab-appearance"
import {
  tabCoverageLevels,
  tabCoverageValue,
  tabDensityLevels,
  tabDensityPatch,
  tabDisplayModes,
  tabDisplayPatch,
  tabIconShapePatch,
  tabIconShapes,
} from "./tab-appearance-tiers"
import { tileAppearanceLevels } from "./tile-appearance"

export const tabFontFamilies = ["system", "sans", "serif", "mono"] as const
export const tabLayouts = {
  "square-small": [],
  "square-medium": ["stack", "split"],
  small: ["split", "inline"],
  medium: ["split", "inline", "headline"],
  "square-large": ["stack", "split", "poster"],
} as const satisfies Record<TabSize, readonly string[]>
export type TabLayout = (typeof tabLayouts)[TabSize][number]

const tabSizeStyle = cardFrameOverridesSchema.extend({
  display: z.enum(tabDisplayModes).optional(),
  layout: z.enum(["stack", "inline", "split", "headline", "poster"]).optional(),
  density: z.enum(tabDensityLevels).optional(),
  fontFamily: z.enum(tabFontFamilies).optional(),
  fontSize: z.number().int().min(10).max(36).optional(),
  iconShape: z.enum(tabIconShapes).optional(),
  iconScale: z.number().int().min(50).max(150).optional(),
  texture: homeMaterialSchema.optional(),
  coverage: z.enum(tabCoverageLevels).optional(),
  shadow: z.enum(tileAppearanceLevels).optional(),
})
export type TabSizeStyle = z.infer<typeof tabSizeStyle>
export type TabSizeStyles = Partial<Record<TabSize, TabSizeStyle>>

export function maxTabFontSize(size: TabSize) {
  if (size === "square-large") return 36
  if (size === "medium") return 26
  return 18
}

export const tabSizeStylesSchema = z
  .partialRecord(z.enum(Object.keys(tabLayouts) as TabSize[]), tabSizeStyle)
  .refine((styles) =>
    (Object.keys(styles) as TabSize[]).every((size) => {
      const style = styles[size]!
      if (
        style.layout &&
        !tabLayouts[size].some((layout) => layout === style.layout)
      )
        return false
      if (
        size === "square-small" &&
        (style.display || style.fontFamily || style.fontSize || style.coverage)
      )
        return false
      return !style.fontSize || style.fontSize <= maxTabFontSize(size)
    })
  )

export function patchTabSizeStyle(
  styles: TabSizeStyles,
  size: TabSize,
  patch: TabSizeStyle | null
): TabSizeStyles {
  const next = { ...styles }
  const style = patch && { ...styles[size], ...patch }
  if (style) {
    for (const key of Object.keys(style) as (keyof TabSizeStyle)[]) {
      if (style[key] === undefined) delete style[key]
    }
  }
  if (style && Object.keys(style).length) next[size] = style
  else delete next[size]
  tabSizeStylesSchema.parse(next)
  return next
}

const layoutPatches = {
  stack: {
    direction: "top",
    justify: "center",
    align: "center",
    textAlign: "center",
  },
  inline: {
    direction: "left",
    justify: "start",
    align: "center",
    textAlign: "left",
  },
  split: {
    direction: "right",
    justify: "between",
    align: "center",
    textAlign: "left",
  },
  headline: {
    direction: "right",
    justify: "between",
    align: "center",
    textAlign: "left",
    fontWeight: 600,
    fontSize: 21,
    paddingX: 20,
  },
  poster: {
    direction: "top",
    justify: "between",
    align: "start",
    textAlign: "left",
    fontWeight: 700,
    fontSize: 28,
    paddingX: 22,
    paddingY: 22,
    maxLines: 2,
  },
} as const satisfies Record<TabLayout, Partial<TabAppearance>>

export type TabStyle = {
  appearance: TabAppearance
  texture: HomeMaterial
  coverage: number
  showHost?: boolean
}

export function resolveTabStyle(
  size: TabSize,
  base: TabStyle,
  style: TabSizeStyle | undefined
): TabStyle {
  if (!style) return base
  const shape = isSquareTabSize(size) ? "square" : "strip"
  const display =
    size === "square-small"
      ? "icon"
      : (style.display ?? base.appearance.display)
  const layout = display === "both" ? style.layout : undefined
  const appearance = {
    ...base.appearance,
    ...(style.density && tabDensityPatch(style.density)[shape]),
    ...(style.display && tabDisplayPatch(style.display)[shape]),
    ...(layout && layoutPatches[layout]),
    ...(style.iconShape && tabIconShapePatch(style.iconShape)[shape]),
    display,
    shadow: style.shadow ?? base.appearance.shadow,
    fontFamily: style.fontFamily ?? base.appearance.fontFamily,
  }
  if (style.fontSize) appearance.fontSize = style.fontSize
  if (style.iconScale) appearance.iconScale = style.iconScale
  return {
    appearance,
    texture: style.texture ?? base.texture,
    coverage: style.coverage ? tabCoverageValue(style.coverage) : base.coverage,
    showHost: layout === "poster" || layout === "headline",
  }
}
