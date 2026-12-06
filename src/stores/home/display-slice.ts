import type { HomeSettings } from "@/lib/home-settings"
import {
  isDotMatrixColor,
  sanitizeDotMatrixText,
} from "@/lib/home/dot-matrix-settings"
import { clampNarrowGridColumns } from "@/lib/home/layout"
import { clampGridScale } from "@/lib/grid/grid-layout"
import type { SetHomeSettings } from "@/stores/home/types"

export function createDisplaySlice(set: SetHomeSettings) {
  return {
    setBackgroundType: (backgroundType: HomeSettings["backgroundType"]) =>
      set({ backgroundType }),
    setBackgroundImage: (backgroundImage: HomeSettings["backgroundImage"]) =>
      set({ backgroundImage }),
    setBackgroundPalette: (
      backgroundPalette: HomeSettings["backgroundPalette"]
    ) => set({ backgroundPalette }),
    setLayoutMode: (layoutMode: HomeSettings["layoutMode"]) =>
      set({ layoutMode }),
    setWideGridColumns: (wideGridColumns: HomeSettings["wideGridColumns"]) =>
      set((state) => ({
        wideGridColumns,
        narrowGridColumns: clampNarrowGridColumns(
          state.narrowGridColumns,
          wideGridColumns
        ),
      })),
    setNarrowGridColumns: (
      narrowGridColumns: HomeSettings["narrowGridColumns"]
    ) =>
      set((state) => ({
        narrowGridColumns: clampNarrowGridColumns(
          narrowGridColumns,
          state.wideGridColumns
        ),
      })),
    setGridScale: (value: number) => {
      const gridScale = clampGridScale(value)
      if (gridScale !== null) set({ gridScale })
    },
    setTraditionalTopSpacing: (
      traditionalTopSpacing: HomeSettings["traditionalTopSpacing"]
    ) => set({ traditionalTopSpacing }),
    setTopComponent: (topComponent: HomeSettings["topComponent"]) =>
      set({ topComponent }),
    setContent: (content: HomeSettings["content"]) => set({ content }),
    setText: (text: string) => set({ text: sanitizeDotMatrixText(text) }),
    setPet: (pet: HomeSettings["pet"]) => set({ pet }),
    setColor: (color: string) => {
      if (isDotMatrixColor(color)) set({ color })
    },
  }
}
