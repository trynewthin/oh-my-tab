import {
  cardFrameSchema,
  cardFrameOverridesSchema,
  type CardFrame,
} from "@/lib/appearance/card-frame"
import {
  iconProtectionSchema,
  type IconEffect,
} from "@/lib/appearance/icon-protection"
import {
  patchTabSizeStyle,
  type TabSizeStyle,
} from "@/lib/appearance/tab-size-style"
import type { TabSize } from "@/lib/grid/types"
import {
  type HomeSettings,
  clampTabEffectCoverage,
  patchTabAppearance,
  patchUnifiedTabAppearance,
  resetAllTabStyles,
  resetSquareTabStyle,
  resetTabStyle,
  defaultFolderStyle,
} from "@/lib/home"
import {
  sanitizeFolderBorder,
  type FolderBorder,
} from "@/lib/appearance/folder-border"
import {
  sanitizeSquareTabAppearance,
  type TabAppearance,
} from "@/lib/appearance/tab-appearance"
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
    setCardFrame: (patch: Partial<CardFrame>) =>
      set((state) => ({
        cardFrame: cardFrameSchema.parse({ ...state.cardFrame, ...patch }),
      })),
    setFolderFrame: (patch: Partial<CardFrame>) =>
      set((state) => {
        const folderFrame = cardFrameOverridesSchema.parse({
          ...state.folderFrame,
          ...patch,
        })
        if (folderFrame.radius === undefined) delete folderFrame.radius
        if (folderFrame.border === undefined) delete folderFrame.border
        return { folderFrame }
      }),
    setIconProtection: (effect: IconEffect) =>
      set({ iconProtection: iconProtectionSchema.parse(effect) }),
    setTabSizeStyle: (size: TabSize, patch: TabSizeStyle | null) =>
      set((state) => ({
        tabSizeStyles: patchTabSizeStyle(state.tabSizeStyles, size, patch),
      })),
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
