import { cardFrameSchema, defaultCardFrame } from "@/lib/appearance/card-frame"
import {
  defaultIconProtection,
  iconProtectionSchema,
} from "@/lib/appearance/icon-protection"
import { z } from "zod"
import { tabSizeStylesSchema } from "@/lib/appearance/tab-size-style"
import { homeMaterialSchema, type HomeMaterial } from "@/lib/material/registry"
import {
  DEFAULT_SQUARE_TAB_APPEARANCE,
  DEFAULT_TAB_APPEARANCE,
  sanitizeSquareTabAppearance,
  sanitizeTabAppearance,
  validTabAppearance,
  type TabAppearance,
} from "@/lib/appearance/tab-appearance"

export type EffectStyle = HomeMaterial
export type TabTexture = EffectStyle

export const MIN_TAB_EFFECT_COVERAGE = 20
export const MAX_TAB_EFFECT_COVERAGE = 100
export const DEFAULT_TAB_EFFECT_COVERAGE = 65
export const DEFAULT_TAB_TEXTURE: TabTexture = "burning"

const coverage = z
  .number()
  .min(MIN_TAB_EFFECT_COVERAGE)
  .max(MAX_TAB_EFFECT_COVERAGE)
const appearance = z.custom<TabAppearance>(validTabAppearance).optional()

export const tabStyleFields = {
  cardFrame: cardFrameSchema.optional(),
  tabSizeStyles: tabSizeStylesSchema.optional(),
  iconProtection: iconProtectionSchema.optional(),
  tabAppearance: appearance,
  tabTexture: homeMaterialSchema,
  tabEffectCoverage: coverage,
  newTabsDynamicEffect: z.boolean(),
  squareTabAppearance: appearance,
  squareTabTexture: homeMaterialSchema.optional(),
  squareTabEffectCoverage: coverage.optional(),
}

export function clampTabEffectCoverage(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(
        Math.min(
          MAX_TAB_EFFECT_COVERAGE,
          Math.max(MIN_TAB_EFFECT_COVERAGE, value)
        )
      )
    : undefined
}

export function syncTabRadius(
  appearance: TabAppearance,
  radius: number
): TabAppearance {
  return appearance.radius === radius ? appearance : { ...appearance, radius }
}

// 旧版 folderRadius 为未保存标签外观的配置提供默认圆角。
export function normalizeHomeTabAppearance(
  appearance: TabAppearance | undefined,
  legacyRadius: number | undefined
) {
  return sanitizeTabAppearance({
    ...appearance,
    radius: appearance?.radius ?? legacyRadius,
  })
}

export function sanitizeTabStyleSettings(
  saved: Partial<Record<keyof typeof tabStyleFields, unknown>> | null,
  tabAppearance: TabAppearance
) {
  return {
    cardFrame: cardFrameSchema.safeParse(saved?.cardFrame).data ?? {
      ...defaultCardFrame,
    },
    iconProtection:
      iconProtectionSchema.safeParse(saved?.iconProtection).data ??
      defaultIconProtection,
    tabSizeStyles:
      tabSizeStylesSchema.safeParse(saved?.tabSizeStyles).data ?? {},
    tabAppearance,
    tabTexture:
      homeMaterialSchema.safeParse(saved?.tabTexture).data ??
      DEFAULT_TAB_TEXTURE,
    tabEffectCoverage:
      clampTabEffectCoverage(saved?.tabEffectCoverage) ??
      DEFAULT_TAB_EFFECT_COVERAGE,
    newTabsDynamicEffect: saved?.newTabsDynamicEffect === true,
    squareTabAppearance: syncTabRadius(
      sanitizeSquareTabAppearance(saved?.squareTabAppearance),
      tabAppearance.radius
    ),
    squareTabTexture:
      homeMaterialSchema.safeParse(saved?.squareTabTexture).data ??
      DEFAULT_TAB_TEXTURE,
    squareTabEffectCoverage:
      clampTabEffectCoverage(saved?.squareTabEffectCoverage) ??
      DEFAULT_TAB_EFFECT_COVERAGE,
  }
}

type TabAppearances = {
  tabAppearance: TabAppearance
  squareTabAppearance: TabAppearance
}

export function patchTabAppearance(
  state: TabAppearances,
  patch: Partial<TabAppearance>
) {
  const tabAppearance = sanitizeTabAppearance({
    ...state.tabAppearance,
    ...patch,
  })
  return {
    tabAppearance,
    folderRadius: tabAppearance.radius,
    squareTabAppearance: syncTabRadius(
      state.squareTabAppearance,
      tabAppearance.radius
    ),
  }
}

export function resetTabStyle(state: TabAppearances) {
  return {
    ...patchTabAppearance(state, {
      ...DEFAULT_TAB_APPEARANCE,
      radius: state.tabAppearance.radius,
      iconRadius: state.tabAppearance.iconRadius,
    }),
    tabTexture: DEFAULT_TAB_TEXTURE,
    tabEffectCoverage: DEFAULT_TAB_EFFECT_COVERAGE,
  }
}

export function resetSquareTabStyle(state: TabAppearances) {
  return {
    squareTabAppearance: {
      ...DEFAULT_SQUARE_TAB_APPEARANCE,
      radius: state.tabAppearance.radius,
      iconRadius: state.squareTabAppearance.iconRadius,
    },
    squareTabTexture: DEFAULT_TAB_TEXTURE,
    squareTabEffectCoverage: DEFAULT_TAB_EFFECT_COVERAGE,
  }
}

/** 原子更新条形与方形标签外观，并保持共享圆角一致。 */
export function patchUnifiedTabAppearance(
  state: TabAppearances,
  patch: {
    strip: Partial<TabAppearance>
    square: Partial<TabAppearance>
  }
) {
  const tabAppearance = sanitizeTabAppearance({
    ...state.tabAppearance,
    ...patch.strip,
  })
  return {
    tabAppearance,
    folderRadius: tabAppearance.radius,
    squareTabAppearance: syncTabRadius(
      sanitizeSquareTabAppearance({
        ...state.squareTabAppearance,
        ...patch.square,
      }),
      tabAppearance.radius
    ),
  }
}

/** 原子重置条形与方形标签的全部样式、圆角与纹理。 */
export function resetAllTabStyles() {
  return {
    cardFrame: { ...defaultCardFrame },
    iconProtection: defaultIconProtection,
    tabAppearance: { ...DEFAULT_TAB_APPEARANCE },
    folderRadius: DEFAULT_TAB_APPEARANCE.radius,
    squareTabAppearance: { ...DEFAULT_SQUARE_TAB_APPEARANCE },
    tabTexture: DEFAULT_TAB_TEXTURE,
    squareTabTexture: DEFAULT_TAB_TEXTURE,
    tabEffectCoverage: DEFAULT_TAB_EFFECT_COVERAGE,
    squareTabEffectCoverage: DEFAULT_TAB_EFFECT_COVERAGE,
  }
}
