import {
  addQuickSiteControl,
  addQuickSystemControl,
  placeQuickControl,
  removeQuickControl,
  updateQuickSiteControl,
} from "@/lib/home/quick-bar-settings"
import type { HomeSettings } from "@/lib/home-settings"
import type { QuickBarCenter, QuickBarSide } from "@/lib/quick-bar"
import type { SystemActionId } from "@/lib/system-actions"
import type { SetHomeSettings } from "@/stores/home/types"

export function createQuickBarSlice(
  set: SetHomeSettings,
  get: () => HomeSettings
) {
  return {
    addQuickSystemControl: (side: QuickBarSide, action: SystemActionId) => {
      const quickBar = addQuickSystemControl(
        get().quickBar,
        side,
        crypto.randomUUID(),
        action
      )
      if (quickBar) set({ quickBar })
    },
    addQuickSiteControl: (side: QuickBarSide, name: string, url: string) => {
      const quickBar = addQuickSiteControl(
        get().quickBar,
        side,
        crypto.randomUUID(),
        name,
        url
      )
      if (!quickBar) return false
      set({ quickBar })
      return true
    },
    updateQuickSiteControl: (id: string, name: string, url: string) => {
      const quickBar = updateQuickSiteControl(get().quickBar, id, name, url)
      if (!quickBar) return false
      set({ quickBar })
      return true
    },
    removeQuickControl: (id: string) =>
      set((state) => ({ quickBar: removeQuickControl(state.quickBar, id) })),
    placeQuickControl: (id: string, side: QuickBarSide, index: number) =>
      set((state) => ({
        quickBar: placeQuickControl(state.quickBar, id, side, index),
      })),
    setQuickBarCenter: (center: QuickBarCenter) =>
      set((state) => ({ quickBar: { ...state.quickBar, center } })),
  }
}
