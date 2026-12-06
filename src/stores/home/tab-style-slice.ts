import type { HomeSettings } from "@/lib/home-settings"
import {
  clampTabEffectCoverage,
  patchTabAppearance,
  patchUnifiedTabAppearance,
  resetAllTabStyles,
  resetSquareTabStyle,
  resetTabStyle,
} from "@/lib/home/tab-style-settings"
import { defaultFolderStyle } from "@/lib/home/folder-settings"
import { sanitizeFolderBorder, type FolderBorder } from "@/lib/folder-border"
import {
  sanitizeSquareTabAppearance,
  type TabAppearance,
} from "@/lib/tab-appearance"
import type { SetHomeSettings } from "@/stores/home/types"

export function createTabStyleSlice(set: SetHomeSettings) {
  function setTabAppearance(patch: Partial<TabAppearance>) {
    set((state) => patchTabAppearance(state, patch))
  }

  function setComponentRadius(radius: number) {
    if (Number.isFinite(radius)) setTabAppearance({ radius })
  }

  return {
    setTabAppearance,
    setComponentRadius,
    setFolderRadius: setComponentRadius,
    setFolderStyle: (folderStyle: HomeSettings["folderStyle"]) =>
      set({ folderStyle }),
    setFolderShadow: (folderShadow: HomeSettings["folderShadow"]) =>
      set({ folderShadow }),
    setFolderBorder: (patch: Partial<FolderBorder>) =>
      set((state) => ({
        folderBorder: sanitizeFolderBorder({ ...state.folderBorder, ...patch }),
      })),
    resetFolderStyle: () => set(defaultFolderStyle),
    setTabTexture: (tabTexture: HomeSettings["tabTexture"]) =>
      set({ tabTexture }),
    setTabEffectCoverage: (value: number) => {
      const tabEffectCoverage = clampTabEffectCoverage(value)
      if (tabEffectCoverage !== undefined) set({ tabEffectCoverage })
    },
    setNewTabsDynamicEffect: (newTabsDynamicEffect: boolean) =>
      set({ newTabsDynamicEffect }),
    setSquareTabAppearance: (patch: Partial<TabAppearance>) =>
      set((state) => ({
        squareTabAppearance: sanitizeSquareTabAppearance({
          ...state.squareTabAppearance,
          ...patch,
          radius: state.tabAppearance.radius,
        }),
      })),
    setSquareTabTexture: (squareTabTexture: HomeSettings["squareTabTexture"]) =>
      set({ squareTabTexture }),
    setSquareTabEffectCoverage: (value: number) => {
      const squareTabEffectCoverage = clampTabEffectCoverage(value)
      if (squareTabEffectCoverage !== undefined)
        set({ squareTabEffectCoverage })
    },
    resetTabStyle: () => set(resetTabStyle),
    resetSquareTabStyle: () => set(resetSquareTabStyle),
    applyUnifiedTabAppearance: (patch: {
      strip: Partial<TabAppearance>
      square: Partial<TabAppearance>
    }) => set((state) => patchUnifiedTabAppearance(state, patch)),
    setUnifiedTabTexture: (texture: HomeSettings["tabTexture"]) =>
      set({ tabTexture: texture, squareTabTexture: texture }),
    setUnifiedTabEffectCoverage: (value: number) => {
      const coverage = clampTabEffectCoverage(value)
      if (coverage !== undefined)
        set({ tabEffectCoverage: coverage, squareTabEffectCoverage: coverage })
    },
    resetAllTabStyles: () => set(resetAllTabStyles),
  }
}
