import {
  DEFAULT_SQUARE_TAB_APPEARANCE,
  DEFAULT_TAB_APPEARANCE,
  type TabAppearance,
} from "@/lib/tab-appearance"
import {
  tileBorderLevel,
  type TileAppearanceLevel,
} from "@/lib/tile-appearance"

export type UnifiedTabAppearancePatch = {
  strip: Partial<TabAppearance>
  square: Partial<TabAppearance>
}

export const tabDisplayModes = ["both", "icon", "text"] as const
export type TabDisplayMode = (typeof tabDisplayModes)[number]

export const tabDensityLevels = ["compact", "standard", "comfortable"] as const
export type TabDensityLevel = (typeof tabDensityLevels)[number]

export const tabIconShapes = ["sharp", "rounded", "circle"] as const
export type TabIconShape = (typeof tabIconShapes)[number]

export const tabCoverageLevels = ["small", "medium", "large"] as const
export type TabCoverageLevel = (typeof tabCoverageLevels)[number]

type DensityPreset = Pick<
  TabAppearance,
  "paddingX" | "paddingY" | "gap" | "fontSize" | "iconScale"
>

const densityFields = [
  "paddingX",
  "paddingY",
  "gap",
  "fontSize",
  "iconScale",
] as const

// 标准档位与条形、方形标签的默认外观数值完全一致。
const densityPresets: Record<
  TabDensityLevel,
  { strip: DensityPreset; square: DensityPreset }
> = {
  compact: {
    strip: { paddingX: 12, paddingY: 6, gap: 8, fontSize: 13, iconScale: 85 },
    square: { paddingX: 6, paddingY: 6, gap: 4, fontSize: 12, iconScale: 85 },
  },
  standard: {
    strip: {
      paddingX: DEFAULT_TAB_APPEARANCE.paddingX,
      paddingY: DEFAULT_TAB_APPEARANCE.paddingY,
      gap: DEFAULT_TAB_APPEARANCE.gap,
      fontSize: DEFAULT_TAB_APPEARANCE.fontSize,
      iconScale: DEFAULT_TAB_APPEARANCE.iconScale,
    },
    square: {
      paddingX: DEFAULT_SQUARE_TAB_APPEARANCE.paddingX,
      paddingY: DEFAULT_SQUARE_TAB_APPEARANCE.paddingY,
      gap: DEFAULT_SQUARE_TAB_APPEARANCE.gap,
      fontSize: DEFAULT_SQUARE_TAB_APPEARANCE.fontSize,
      iconScale: DEFAULT_SQUARE_TAB_APPEARANCE.iconScale,
    },
  },
  comfortable: {
    strip: {
      paddingX: 20,
      paddingY: 12,
      gap: 16,
      fontSize: 16,
      iconScale: 115,
    },
    square: {
      paddingX: 12,
      paddingY: 12,
      gap: 8,
      fontSize: 16,
      iconScale: 115,
    },
  },
}

const iconShapeRadii: Record<TabIconShape, number> = {
  sharp: 0,
  rounded: 24,
  circle: 50,
}

const coverageValues: Record<TabCoverageLevel, number> = {
  small: 40,
  medium: 65,
  large: 90,
}

export function tabDisplayMode(
  strip: TabAppearance,
  square: TabAppearance
): TabDisplayMode | null {
  return strip.display === square.display ? strip.display : null
}

/** 切换显示内容时，单元素模式居中，双元素模式恢复条形与方形各自的默认对齐。 */
export function tabDisplayPatch(
  display: TabDisplayMode
): UnifiedTabAppearancePatch {
  if (display === "both") {
    return {
      strip: {
        display: "both",
        justify: DEFAULT_TAB_APPEARANCE.justify,
        align: DEFAULT_TAB_APPEARANCE.align,
        textAlign: DEFAULT_TAB_APPEARANCE.textAlign,
      },
      square: {
        display: "both",
        justify: DEFAULT_SQUARE_TAB_APPEARANCE.justify,
        align: DEFAULT_SQUARE_TAB_APPEARANCE.align,
        textAlign: DEFAULT_SQUARE_TAB_APPEARANCE.textAlign,
      },
    }
  }
  if (display === "icon") {
    return {
      strip: { display: "icon", justify: "center", align: "center" },
      square: { display: "icon", justify: "center", align: "center" },
    }
  }
  return {
    strip: {
      display: "text",
      justify: "center",
      align: "center",
      textAlign: "center",
    },
    square: {
      display: "text",
      justify: "center",
      align: "center",
      textAlign: "center",
    },
  }
}

function matchesDensity(appearance: TabAppearance, preset: DensityPreset) {
  return densityFields.every((field) => appearance[field] === preset[field])
}

export function tabDensityLevel(
  strip: TabAppearance,
  square: TabAppearance
): TabDensityLevel | null {
  return (
    tabDensityLevels.find(
      (level) =>
        matchesDensity(strip, densityPresets[level].strip) &&
        matchesDensity(square, densityPresets[level].square)
    ) ?? null
  )
}

export function tabDensityPatch(
  level: TabDensityLevel
): UnifiedTabAppearancePatch {
  return {
    strip: { ...densityPresets[level].strip },
    square: { ...densityPresets[level].square },
  }
}

export function tabIconShape(
  strip: TabAppearance,
  square: TabAppearance
): TabIconShape | null {
  if (strip.iconRadius !== square.iconRadius) return null
  return (
    tabIconShapes.find((shape) => iconShapeRadii[shape] === strip.iconRadius) ??
    null
  )
}

export function tabIconShapePatch(
  shape: TabIconShape
): UnifiedTabAppearancePatch {
  const iconRadius = iconShapeRadii[shape]
  return {
    strip: { iconRadius },
    square: { iconRadius },
  }
}

export function tabCoverageLevel(
  stripCoverage: number,
  squareCoverage: number
): TabCoverageLevel | null {
  if (stripCoverage !== squareCoverage) return null
  return (
    tabCoverageLevels.find(
      (level) => coverageValues[level] === stripCoverage
    ) ?? null
  )
}

export function tabCoverageValue(level: TabCoverageLevel): number {
  return coverageValues[level]
}

export function tabBorderLevel(
  strip: TabAppearance,
  square: TabAppearance
): TileAppearanceLevel | null {
  const stripLevel = tileBorderLevel({
    style: strip.borderStyle,
    width: strip.borderWidth,
    opacity: strip.borderOpacity,
  })
  const squareLevel = tileBorderLevel({
    style: square.borderStyle,
    width: square.borderWidth,
    opacity: square.borderOpacity,
  })
  return stripLevel !== null && stripLevel === squareLevel ? stripLevel : null
}

export function tabShadowLevel(
  strip: TabAppearance,
  square: TabAppearance
): TileAppearanceLevel | null {
  return strip.shadow === square.shadow ? strip.shadow : null
}
