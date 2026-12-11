import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, expect, test, vi } from "vitest"
import MaterialPlacementPreview from "@/components/settings/personalization/material/material-placement-preview"
import SettingsApplication from "@/components/settings/settings-application"
import { resolveMaterials } from "@/lib/material/config"
import { materialPreviewPresets } from "@/lib/material/preview"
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

vi.mock("@/components/settings/settings-views", async () => {
  const { default: MaterialPane } =
    await import("@/components/settings/personalization/material/material-pane")
  return {
    settingsViews: {
      "search-engines": () => null,
      "personalization-appearance": () => null,
      "personalization-material": MaterialPane,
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

test("renders the material preset with customization collapsed", () => {
  useSystemOverlayStore.getState().openSettings()
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain('<div data-shell-background="true"></div>')
  expect(html).toContain("data-material-preview-stage")
  expect(html).toContain('data-texture="settings-material-preview-background"')
  expect(html).not.toContain('data-texture="settings-material-preview-card"')
  expect(html).not.toContain('data-texture="settings-material-preview-control"')
  expect(html).toContain('aria-label="settings.material.customizePreview"')
  expect(html).not.toContain("data-material-placement=")
})

test("does not mount a material when another settings page is open", () => {
  useSystemOverlayStore.getState().openSettings("personalization-appearance")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toMatch(/data-surface="window" style="--surface-accent:[^"]+"/)
  expect(html).not.toMatch(/data-ui-(radius|border|shadow)=/)
  expect(html).not.toContain("data-texture")
})

test("MaterialPlacementPreview keeps control glass outside dt and material previews isolate the control image", () => {
  const previewHtml = renderToStaticMarkup(
    createElement(MaterialPlacementPreview, {
      scene: materialPreviewPresets["liquid-glass"],
      materials: resolveMaterials({
        scope: "preview",
        placement: "background",
      }),
      color: "#3b82f6",
      fairIsle: {
        texture: {
          backgroundImage: "",
          svg: "",
          rows: 1,
          columns: 1,
          featureRow: 0,
        },
      },
      backgroundRef: { current: null },
      cardRef: { current: null },
      onPan: () => {},
      catalog: null,
      catalogId: "catalog",
      catalogExpanded: true,
      onToggleCatalog: () => {},
      customizationExpanded: true,
      onToggleCustomization: () => {},
      onAssign: () => {},
      onEdit: () => {},
      onReset: () => {},
    })
  )
  expect(previewHtml).toContain(
    '<div data-texture="settings-material-preview-toolbar"></div><dt class="relative shrink-0 text-muted-foreground">'
  )
  expect(previewHtml).not.toMatch(
    /<dt[^>]*><div data-texture="settings-material-preview-toolbar">/
  )

  useSystemOverlayStore.getState().openSettings()
  const paneHtml = renderToStaticMarkup(
    createElement(SettingsApplication, props)
  )
  // 预览舞台与材质目录都是隔离作用域，不再依赖手写的 bg-none 或变量豁免。
  expect(
    paneHtml.match(
      /data-surface="preview" data-surface-isolated="" style="[^"]*--surface-control-image:none(?:;|")/g
    )
  ).toHaveLength(2)
  expect(paneHtml).not.toContain("bg-none")
})
