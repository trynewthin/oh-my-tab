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
import type { TabAppearance } from "@/lib/tab-appearance"

export type { BackgroundType } from "@/lib/home/background"
export type {
  TopComponent,
  MatrixContent,
} from "@/lib/home/dot-matrix-settings"
export type { FolderStyle } from "@/lib/home/folder-settings"
export type { HomeLayoutMode } from "@/lib/home/layout"
export type { SearchBoxStyle } from "@/lib/home/search-settings"
export type { EffectStyle, TabTexture } from "@/lib/home/tab-style-settings"
export {
  DEFAULT_FOLDER_RADIUS,
  MAX_FOLDER_RADIUS,
  clampFolderRadius,
} from "@/lib/home/folder-settings"
export {
  DEFAULT_TAB_EFFECT_COVERAGE,
  MIN_TAB_EFFECT_COVERAGE,
  MAX_TAB_EFFECT_COVERAGE,
  normalizeHomeTabAppearance,
} from "@/lib/home/tab-style-settings"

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
