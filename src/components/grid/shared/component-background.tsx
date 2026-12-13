import { resolveCardFrame } from "@/lib/appearance/card-frame"
import type { HomeMaterial } from "@/lib/material/registry"
import { subscribeThemeChange } from "@/components/effects/theme-observer"
import { linkedShell } from "@/lib/appearance/linked-shell"
import type { BurningFrameScope } from "@/components/effects/burning-clock"
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
} from "react"
import { resolveFolderGlow } from "@/lib/appearance/folder-glow"
import { mountPixiFolder } from "@/components/effects/pixi-folder"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import "./component-background.css"

export default function ComponentBackground({
  color,
  appearanceId,
  coupledMaterial,
  animated = false,
  scope,
  applyFolderShadow = false,
}: {
  color: string
  appearanceId?: string
  coupledMaterial?: HomeMaterial
  animated?: boolean
  scope?: BurningFrameScope
  applyFolderShadow?: boolean
}) {
  const configuredStyle = useHomeSettingsStore((state) => state.folderStyle)
  const folderStyle =
    configuredStyle === "linked" && !coupledMaterial ? "noise" : configuredStyle
  const folderShadow = useHomeSettingsStore((state) =>
    applyFolderShadow ? resolveCardFrame(state, "folder").shadow : undefined
  )
  const backgroundType = useHomeSettingsStore((state) => state.backgroundType)
  const glass = backgroundType !== "solid"
  const ref = useRef<HTMLDivElement>(null)
  const noiseId = useId().replaceAll(":", "")
  const glowId = appearanceId ?? noiseId
  const glow = useMemo(() => resolveFolderGlow(glowId), [glowId])
  useEffect(() => {
    if (folderStyle !== "classic" || !ref.current) return
    return mountPixiFolder(ref.current, color, animated, glow, scope)
  }, [folderStyle, color, animated, glow, scope])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-animated={animated ? "true" : undefined}
      data-folder-shadow={folderShadow}
      className={`folder-glass folder-glass--${folderStyle} ${glass ? "folder-glass--blur" : ""} pointer-events-none absolute inset-0 z-0 rounded-[inherit]`}
      style={
        {
          "--folder-color": color,
          "--glow-x": `${glow.x * 100}%`,
          "--glow-y": `${glow.y * 100}%`,
          "--glow-radius-x": `${glow.radiusX * 100}%`,
          "--glow-radius-y": `${glow.radiusY * 100}%`,
          "--glow-opacity": `${glow.opacity * 100}%`,
        } as CSSProperties
      }
    >
      {folderStyle === "linked" &&
        coupledMaterial &&
        coupledMaterial !== "none" && (
          <LinkedGlow color={color} material={coupledMaterial} />
        )}
      {folderStyle === "noise" && (
        <>
          <div className="folder-noise-gradient" />
          <svg
            className="folder-noise-texture"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
          >
            <filter id={noiseId}>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.72"
                numOctaves="4"
                seed="8"
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter={`url(#${noiseId})`} />
          </svg>
        </>
      )}
    </div>
  )
}

function isDark() {
  return document.documentElement.classList.contains("dark")
}

function LinkedGlow({
  color,
  material,
}: {
  color: string
  material: HomeMaterial
}) {
  const dark = useSyncExternalStore(subscribeThemeChange, isDark, () => false)
  const direction = useHomeSettingsStore((state) =>
    material === "burning-v2" ? state.burningV2.direction : "right-in"
  )
  const mode = useHomeSettingsStore((state) =>
    material === "topo-contour"
      ? state.topoContour.colorMode
      : material === "sun-caustics"
        ? state.sunCaustics.colorMode
        : material === "burning-v2" && state.burningV2.colorMode === "mono"
          ? "mono"
          : "harmony"
  )
  const still = useHomeSettingsStore(
    (state) => material === "sun-caustics" && state.sunCaustics.speed === 0
  )
  const { glow, rim, duration } = linkedShell(
    material,
    color,
    dark,
    mode,
    direction
  )
  return (
    <div
      className="folder-linked-glow"
      data-material={material}
      data-pulse={duration && !still ? "" : undefined}
      style={
        {
          backgroundImage: glow,
          "--folder-rim": rim,
          "--pulse-duration": duration,
        } as CSSProperties
      }
    />
  )
}
