import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, expect, test, vi } from "vitest"
import { DEFAULT_BURNING_V2 } from "@/lib/material/burning-v2"
import { DEFAULT_TOPO_CONTOUR } from "@/lib/material/topo-contour"
import { DEFAULT_SUN_CAUSTICS } from "@/lib/material/sun-caustics"
import {
  defaultPopupAppearance,
  popupAppearanceSchema,
} from "@/lib/appearance/popup-appearance"
import PopupSurface from "@/components/popup/popup-surface"

const popup = vi.hoisted(() => ({ effect: "none" }))

vi.mock("@/stores/home-settings-store", () => {
  const state = {
    popupAppearance: {
      get effect() {
        return popup.effect
      },
      width: 480,
      padding: 28,
      color: "#8844cc",
      animated: false,
    },
    tabTexture: "topo-contour",
    color: "#3478f6",
    burningAmplitude: 1,
    burningV2: DEFAULT_BURNING_V2,
    topoContour: DEFAULT_TOPO_CONTOUR,
    sunCaustics: DEFAULT_SUN_CAUSTICS,
    transitionsEnabled: true,
  }
  return {
    useHomeSettingsStore: (select: (current: typeof state) => unknown) =>
      select(state),
  }
})

afterEach(() => {
  popup.effect = "none"
  vi.unstubAllGlobals()
})

test("the settings preview and extension Popup use the same configured surface", () => {
  vi.stubGlobal("location", { protocol: "chrome-extension:" })
  vi.stubGlobal("chrome", {
    runtime: {
      getManifest: () => ({ action: { default_popup: "popup.html" } }),
    },
  })
  for (const preview of [true, false]) {
    const markup = renderToStaticMarkup(
      createElement(PopupSurface, { preview })
    )
    expect(markup).toContain("width:480px;padding:28px")
    expect(markup).not.toContain("data-effect-style")
  }
})

test("a standalone web Popup ignores imported extension appearance", () => {
  vi.stubGlobal("location", { protocol: "https:" })
  const markup = renderToStaticMarkup(createElement(PopupSurface))
  expect(markup).toContain("width:360px;padding:20px")
  expect(markup).toContain('data-effect-style="topo-contour"')
  expect(markup).toContain("data-topo-contour-canvas")
})

test("Popup appearance accepts and renders a canvas for Pixel burn V2", () => {
  popup.effect = "burning-v2"
  const html = renderToStaticMarkup(
    createElement(PopupSurface, { preview: true })
  )
  expect(html).toContain('data-effect-style="burning-v2"')
  expect(html).toContain("data-burning-v2-canvas")
  expect(defaultPopupAppearance.effect).toBe("inherit")
})

test("legacy Popup effect becomes Topo Contour while Sun Caustics renders its own canvas", () => {
  const legacy = { ...defaultPopupAppearance, effect: "particles", width: 480 }
  expect(popupAppearanceSchema.parse(legacy)).toEqual({
    ...legacy,
    effect: "topo-contour",
  })
  popup.effect = "sun-caustics"
  const html = renderToStaticMarkup(
    createElement(PopupSurface, { preview: true })
  )
  expect(html).toContain('data-effect-style="sun-caustics"')
  expect(html).toContain("data-sun-caustics-canvas")
})
