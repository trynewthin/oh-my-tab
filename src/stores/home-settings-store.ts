import { create } from "zustand"
import { project } from "@/lib/data/projection"
import {
  defaultHomeSettings,
  pickHomeSettings,
  sanitizeHomeSettings,
  type HomeSettings,
} from "@/lib/home-settings"
import { createDisplaySlice } from "@/stores/home/display-slice"
import { createMaterialSlice } from "@/stores/home/material-slice"
import { createQuickBarSlice } from "@/stores/home/quick-bar-slice"
import { createSearchSlice } from "@/stores/home/search-slice"
import { createTabStyleSlice } from "@/stores/home/tab-style-slice"

export type { MatrixPet } from "@/lib/matrix-pets"
export type { TabAppearance } from "@/lib/tab-appearance"
export type {
  TopComponent,
  MatrixContent,
  EffectStyle,
  FolderStyle,
  TabTexture,
  BackgroundType,
  SearchBoxStyle,
  HomeLayoutMode,
} from "@/lib/home-settings"
export {
  MIN_TAB_EFFECT_COVERAGE,
  MAX_TAB_EFFECT_COVERAGE,
  DEFAULT_TAB_EFFECT_COVERAGE,
} from "@/lib/home-settings"

type HomeSettingsStore = HomeSettings &
  ReturnType<typeof createDisplaySlice> &
  ReturnType<typeof createMaterialSlice> &
  ReturnType<typeof createQuickBarSlice> &
  ReturnType<typeof createSearchSlice> &
  ReturnType<typeof createTabStyleSlice>

export const useHomeSettingsStore = create<HomeSettingsStore>()(
  project<HomeSettingsStore, HomeSettings>(
    (set, get) => ({
      ...defaultHomeSettings(),
      ...createDisplaySlice(set),
      ...createMaterialSlice(set),
      ...createQuickBarSlice(set, get),
      ...createSearchSlice(set),
      ...createTabStyleSlice(set),
    }),
    {
      section: "home",
      partialize: pickHomeSettings,
      merge: (persisted, current) => ({
        ...current,
        ...sanitizeHomeSettings(persisted),
      }),
    }
  )
)
