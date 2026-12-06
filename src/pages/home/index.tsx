import { useLayoutEffect } from "react"
import { setHomeBurningFramesPaused } from "@/components/effects/burning-clock"
import HomeBackground from "@/pages/home/components/home-background"
import HomeUI from "@/pages/home/components/home-ui"
import SurfaceScope from "@/components/ui/surface-scope"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"

export default function HomePage() {
  const effectsPaused = useSystemOverlayStore(
    (state) => state.active === "settings" || state.closingApp === "settings"
  )
  useLayoutEffect(() => {
    setHomeBurningFramesPaused(effectsPaused)
    return () => setHomeBurningFramesPaused(false)
  }, [effectsPaused])

  return (
    <SurfaceScope
      surface="home"
      data-home-effects-paused={effectsPaused ? "" : undefined}
      className="relative isolate min-h-svh"
      render={(host) => <main {...host} />}
    >
      <HomeBackground />
      <HomeUI />
    </SurfaceScope>
  )
}
