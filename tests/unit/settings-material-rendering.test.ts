import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, expect, test, vi } from "vitest"
import SettingsApplication from "@/components/settings/settings-application"
import type { SurfaceOverrides } from "@/lib/appearance/surface-scope"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock("@/stores/system-overlay-store", async (importOriginal) => {
  const { useSystemOverlayStore } =
    await importOriginal<typeof import("@/stores/system-overlay-store")>()
  // Render current state instead of Zustand's initial SSR hydration snapshot.
  return {
    useSystemOverlayStore: Object.assign(
      (
        selector: (
          state: ReturnType<typeof useSystemOverlayStore.getState>
        ) => unknown
      ) => selector(useSystemOverlayStore.getState()),
      useSystemOverlayStore
    ),
  }
})

vi.mock("@/components/app-window/app-sidebar-layout", async () => {
  const { default: SurfaceScope } =
    await import("@/components/ui/surface-scope")
  return {
    default: ({
      background,
      sidebarBackground,
      surface,
      children,
    }: {
      background?: ReactNode
      sidebarBackground?: ReactNode
      surface?: SurfaceOverrides
      children?: ReactNode
    }) =>
      createElement(
        SurfaceScope,
        { surface: "window", ...surface },
        createElement("div", { "data-shell-background": true }, background),
        createElement("aside", null, sidebarBackground),
        children
      ),
  }
})

vi.mock("@/components/effects/material-surface", () => ({
  default: ({ textureId }: { textureId: string }) =>
    createElement("div", { "data-texture": textureId }),
}))

vi.mock("@/components/effects/burning-v2-surface", () => ({
  default: ({ textureId }: { textureId: string }) =>
    createElement("div", { "data-texture": textureId }),
}))

vi.mock("@/components/settings/settings-views", async () => {
  const { default: MaterialPane } =
    await import("@/components/settings/personalization/material/material-pane")
  return {
    settingsViews: {
      "search-engines": () => null,
      "personalization-appearance": () => null,
      "personalization-material": () =>
        createElement(MaterialPane, { style: "burning" }),
      "personalization-material-burning-v2": () =>
        createElement(MaterialPane, { style: "burning-v2" }),
    },
  }
})

beforeEach(() => {
  useSystemOverlayStore.setState({
    active: null,
    closingApp: null,
    settingsSection: "personalization-material",
  })
})

const props = { onClose: () => {} }

test("renders the burning 4x1 ribbon stage isolated from the settings shell", () => {
  useSystemOverlayStore.getState().openSettings("personalization-material")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain('<div data-shell-background="true"></div>')
  expect(html).toContain('data-material-stage="burning"')
  expect(html).toContain("data-material-preview-stage")
  expect(html).toContain('data-card-scene="small"')
  expect(html).toContain("bookmark-ribbon")
  expect(html).toMatch(
    /data-surface="preview" data-surface-isolated=""[^>]*style="[^"]*--surface-control-image:none(?:;|")/
  )
  expect(html).not.toContain("bg-none")
  expect(html).not.toContain("data-material-custom-section")
})

test("renders multi-parameter materials with custom parameters collapsed by default", () => {
  useSystemOverlayStore
    .getState()
    .openSettings("personalization-material-burning-v2")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain('data-material-stage="burning-v2"')
  expect(html).toContain("data-material-custom-section")
  expect(html).toContain('aria-expanded="false"')
  expect(html).toContain('data-texture="burning-v2-preset-pixel-hearth"')
})

test("does not mount a material when another settings page is open", () => {
  useSystemOverlayStore.getState().openSettings("personalization-appearance")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toMatch(/data-surface="window" style="--surface-accent:[^"]+"/)
  expect(html).not.toMatch(/data-ui-(radius|border|shadow)=/)
  expect(html).not.toContain("data-texture")
})
