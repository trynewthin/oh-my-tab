import type { HomeMaterial } from "@/lib/material/registry"
import type { BurningV2Settings } from "@/lib/material/burning-v2"
import {
  buildSurfacePalette,
  type SurfaceColorMode,
  type SurfaceRgb,
} from "@/lib/material/surface-math"

function rgba({ r, g, b }: SurfaceRgb, alpha: number) {
  return `rgb(${r} ${g} ${b} / ${alpha})`
}

export function linkedShell(
  material: HomeMaterial,
  color: string,
  dark: boolean,
  colorMode: SurfaceColorMode,
  direction: BurningV2Settings["direction"]
) {
  if (material === "none") return {}
  const { base, accent, wash } = buildSurfacePalette(color, dark, colorMode)
  if (material === "topo-contour")
    return {
      glow: `radial-gradient(ellipse 85% 85% at 88% 14%, ${rgba(base, dark ? 0.12 : 0.075)}, ${rgba(accent, dark ? 0.04 : 0.025)} 55%, transparent)`,
      rim: `linear-gradient(to top right, transparent 20%, ${rgba(base, dark ? 0.34 : 0.22)})`,
    }
  if (material === "sun-caustics")
    return {
      glow: `linear-gradient(to bottom left, ${rgba(accent, dark ? 0.14 : 0.1)}, ${rgba(wash, dark ? 0.05 : 0.035)}, ${rgba(base, dark ? 0.08 : 0.05)})`,
      duration: "5s",
    }
  const source =
    material === "burning-v2" && direction === "bottom-up"
      ? "52% calc(100% + 12px)"
      : "calc(100% + 12px) 52%"
  return {
    glow: `radial-gradient(ellipse 62% 62% at ${source}, ${rgba(accent, dark ? 0.2 : 0.12)}, ${rgba(base, dark ? 0.06 : 0.035)} 50%, transparent)`,
    duration: "2.4s",
  }
}
