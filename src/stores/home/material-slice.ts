import {
  applyMaterialPreference,
  type MaterialPreference,
} from "@/lib/home/material-settings"
import {
  popupAppearanceSchema,
  type PopupAppearance,
} from "@/lib/popup-appearance"
import type { SetHomeSettings } from "@/stores/home/types"

export function createMaterialSlice(set: SetHomeSettings) {
  return {
    setMaterialPreference: (config: MaterialPreference) =>
      set((state) => applyMaterialPreference(state, config) ?? state),
    setPopupAppearance: (patch: Partial<PopupAppearance>) =>
      set((state) => {
        const parsed = popupAppearanceSchema.safeParse({
          ...state.popupAppearance,
          ...patch,
        })
        return parsed.success ? { popupAppearance: parsed.data } : state
      }),
    setTransitionsEnabled: (transitionsEnabled: boolean) =>
      set({ transitionsEnabled }),
  }
}
