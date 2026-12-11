import { useHomeSettingsStore } from "@/stores/home-settings-store"
import type { SunCausticsSettings } from "@/lib/material/sun-caustics"
import CanvasMaterialSurface, {
  type CanvasMaterialSurfaceProps,
} from "./canvas-material-surface"
import { createSunCausticsCanvas } from "./sun-caustics-canvas"

export default function SunCausticsSurface({
  params,
  ...props
}: CanvasMaterialSurfaceProps & { params?: SunCausticsSettings }) {
  const settings = useHomeSettingsStore((state) => params ?? state.sunCaustics)
  return (
    <CanvasMaterialSurface
      {...props}
      params={settings}
      material="sun-caustics"
      createCanvas={createSunCausticsCanvas}
    />
  )
}
