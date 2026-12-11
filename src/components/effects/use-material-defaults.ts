import { useShallow } from "zustand/react/shallow"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import type { InheritedMaterials } from "@/lib/material/config"

export function useMaterialDefaults(): InheritedMaterials {
  return useHomeSettingsStore(
    useShallow(
      ({
        burningAmplitude,
        burningV2,
        topoContour,
        sunCaustics,
        fairIsle,
        liquidGlass,
      }) => ({
        burningAmplitude,
        burningV2,
        topoContour,
        sunCaustics,
        fairIsle,
        liquidGlass,
      })
    )
  )
}
