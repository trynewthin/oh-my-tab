import { useShallow } from "zustand/react/shallow"
import {
  resolveCardFrame,
  type CardFrame,
  type CardScope,
} from "@/lib/appearance/card-frame"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

export function useCardFrame(scope: CardScope | undefined) {
  return useHomeSettingsStore(
    useShallow((state) => (scope ? resolveCardFrame(state, scope) : undefined))
  )
}

export function cardFrameAttributes(frame?: CardFrame) {
  return {
    "data-card-radius": frame?.radius,
    "data-card-border": frame?.border,
  }
}

export function useCardFrameAttributes(scope: CardScope | undefined) {
  return cardFrameAttributes(useCardFrame(scope))
}
