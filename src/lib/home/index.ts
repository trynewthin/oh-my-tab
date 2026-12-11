import { backgroundFields, sanitizeBackground } from "@/lib/home/background"
import {
  dotMatrixFields,
  sanitizeDotMatrixSettings,
} from "@/lib/home/dot-matrix-settings"
import {
  folderFields,
  sanitizeFolderSettings,
} from "@/lib/home/folder-settings"
import { layoutFields, sanitizeLayout } from "@/lib/home/layout"
import {
  materialFields,
  sanitizeMaterialSettings,
} from "@/lib/home/material-settings"
import {
  quickBarFields,
  sanitizeQuickBarSettings,
} from "@/lib/home/quick-bar-settings"
import {
  searchFields,
  sanitizeSearchSettings,
} from "@/lib/home/search-settings"
import {
  normalizeHomeTabAppearance,
  sanitizeTabStyleSettings,
  tabStyleFields,
} from "@/lib/home/tab-style-settings"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"

export type { BackgroundType } from "@/lib/home/background"
export {
  isDotMatrixColor,
  sanitizeDotMatrixText,
  type TopComponent,
  type MatrixContent,
} from "@/lib/home/dot-matrix-settings"
export {
  DEFAULT_FOLDER_RADIUS,
  MAX_FOLDER_RADIUS,
  clampFolderRadius,
  defaultFolderStyle,
  type FolderStyle,
} from "@/lib/home/folder-settings"
export {
  clampNarrowGridColumns,
  sanitizeLayout,
  type HomeLayoutMode,
} from "@/lib/home/layout"
export {
  applyMaterialPreference,
  type MaterialPreference,
} from "@/lib/home/material-settings"
export { isMatrixPet, matrixPets, type MatrixPet } from "@/lib/home/matrix-pets"
export {
  MAX_QUICK_CONTROLS_PER_SIDE,
  defaultQuickBar,
  emptyQuickBar,
  normalizeQuickSite,
  placeQuickControl,
  sanitizeQuickBarConfig,
  validQuickBarConfig,
  validQuickBarControl,
  type QuickBarCenter,
  type QuickBarConfig,
  type QuickBarControl,
  type QuickBarSide,
} from "@/lib/home/quick-bar"
export {
  addQuickSiteControl,
  addQuickSystemControl,
  removeQuickControl,
  updateQuickSiteControl,
} from "@/lib/home/quick-bar-settings"
export type { SearchBoxStyle } from "@/lib/home/search-settings"
export {
  DEFAULT_TAB_EFFECT_COVERAGE,
  MIN_TAB_EFFECT_COVERAGE,
  MAX_TAB_EFFECT_COVERAGE,
  DEFAULT_TAB_TEXTURE,
  clampTabEffectCoverage,
  normalizeHomeTabAppearance,
  patchTabAppearance,
  patchUnifiedTabAppearance,
  resetAllTabStyles,
  resetSquareTabStyle,
  resetTabStyle,
  syncTabRadius,
  type EffectStyle,
  type TabTexture,
} from "@/lib/home/tab-style-settings"
export {
  defaultTraditionalTopSpacing,
  isTraditionalTopSpacing,
  traditionalTopInsets,
} from "@/lib/home/top-spacing"

export const homeFieldShapes = {
  ...layoutFields,
  ...quickBarFields,
  ...backgroundFields,
  ...searchFields,
  ...dotMatrixFields,
  ...folderFields,
  ...tabStyleFields,
  ...materialFields,
}

export const HOME_SETTING_KEYS = Object.keys(
  homeFieldShapes
) as (keyof typeof homeFieldShapes)[]

export function pickHomeSettings(source: HomeSettings): HomeSettings {
  return Object.fromEntries(
    HOME_SETTING_KEYS.map((key) => [key, source[key]])
  ) as HomeSettings
}

export type HomeSettings = ReturnType<typeof sanitizeHomeSettings>

export function sanitizeHomeSettings(persisted: unknown) {
  const saved = persisted as
    | (Partial<Record<keyof typeof homeFieldShapes, unknown>> & {
        tabAppearance?: TabAppearance
        folderRadius?: number
      })
    | null
  const tabAppearance = normalizeHomeTabAppearance(
    saved?.tabAppearance,
    saved?.folderRadius
  )
  return {
    ...sanitizeBackground(saved),
    ...sanitizeLayout(saved),
    ...sanitizeQuickBarSettings(saved),
    ...sanitizeSearchSettings(saved),
    ...sanitizeDotMatrixSettings(saved),
    ...sanitizeFolderSettings(saved, tabAppearance.radius),
    ...sanitizeTabStyleSettings(saved, tabAppearance),
    ...sanitizeMaterialSettings(saved),
  } satisfies Record<keyof typeof homeFieldShapes, unknown>
}

export function defaultHomeSettings(): HomeSettings {
  return sanitizeHomeSettings(null)
}
