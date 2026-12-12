import { resolveChromeScale, resolveGridGeometry } from "@/lib/grid/grid-layout"
import { useGridViewportStore } from "@/stores/grid-viewport-store"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

export function useHomeGridGeometry() {
  const viewport = useGridViewportStore()
  const wide = useHomeSettingsStore((state) => state.wideGridColumns)
  const narrow = useHomeSettingsStore((state) => state.narrowGridColumns)
  const target = useHomeSettingsStore((state) => state.gridScale)
  const geometry = resolveGridGeometry(
    viewport.availableWidth,
    wide,
    narrow,
    target
  )
  return {
    ...viewport,
    ...geometry,
    chromeScale: resolveChromeScale(geometry.scale, viewport.viewportHeight),
  }
}
