import { resolveTabStyle, type TabStyle } from "@/lib/appearance/tab-size-style"
import type { HomeMaterial } from "@/lib/material/registry"
import { isSquareTabSize, type TabSize } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

export function useTabAppearance(size: TabSize = "small") {
  const square = isSquareTabSize(size)
  return useHomeSettingsStore((state) =>
    square ? state.squareTabAppearance : state.tabAppearance
  )
}

export function useTabStyle(size: TabSize = "small", perSize = true): TabStyle {
  const square = isSquareTabSize(size)
  const appearance = useTabAppearance(size)
  const texture = useHomeSettingsStore((state) =>
    square ? state.squareTabTexture : state.tabTexture
  )
  const coverage = useHomeSettingsStore((state) =>
    square ? state.squareTabEffectCoverage : state.tabEffectCoverage
  )
  const style = useHomeSettingsStore((state) =>
    perSize ? state.tabSizeStyles[size] : undefined
  )
  return resolveTabStyle(size, { appearance, texture, coverage }, style)
}

export function useCollectionMaterial(collection: { texture?: HomeMaterial }) {
  return useHomeSettingsStore((state) => collection.texture ?? state.tabTexture)
}
