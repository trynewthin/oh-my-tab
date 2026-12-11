import { useHomeSettingsStore } from "@/stores/home-settings-store"
import type { TopoContourSettings } from "@/lib/material/topo-contour"
import CanvasMaterialSurface, {
  type CanvasMaterialSurfaceProps,
} from "./canvas-material-surface"
import { createTopoContourCanvas } from "./topo-contour-canvas"

export default function TopoContourSurface({
  params,
  ...props
}: CanvasMaterialSurfaceProps & { params?: TopoContourSettings }) {
  const settings = useHomeSettingsStore((state) => params ?? state.topoContour)
  return (
    <CanvasMaterialSurface
      {...props}
      params={settings}
      material="topo-contour"
      createCanvas={createTopoContourCanvas}
    />
  )
}
