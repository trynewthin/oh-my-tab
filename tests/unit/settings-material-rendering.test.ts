import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, expect, test, vi } from "vitest"
import SettingsMaterialOptions from "@/components/settings/personalization/settings-material-options"
import { SettingsMaterialParametersFields } from "@/components/settings/personalization/settings-material-parameters"
import MaterialPlacementPreview from "@/components/settings/personalization/material-placement-preview"
import SettingsApplication from "@/components/settings/settings-application"
import { resolveMaterials } from "@/lib/material/config"
import { materialPreviewPresets } from "@/lib/material/preview"
import { materialRegistry, type MaterialConfig } from "@/lib/material/registry"
import type { SurfaceOverrides } from "@/lib/surface/surface-scope"
import {
  hasSettingsMaterialOverrides,
  hasSettingsPanelOverrides,
  patchSettingsMaterialParameters,
  resetSettingsMaterialsPatch,
} from "@/lib/ui-appearance"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"
import { useThemeStore } from "@/stores/theme-store"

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

vi.mock("@/components/application/app-sidebar-layout", async () => {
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

vi.mock("@/stores/theme-store", async (importOriginal) => {
  const { useThemeStore } =
    await importOriginal<typeof import("@/stores/theme-store")>()
  return {
    useThemeStore: Object.assign(
      (
        selector: (state: ReturnType<typeof useThemeStore.getState>) => unknown
      ) => selector(useThemeStore.getState()),
      useThemeStore
    ),
  }
})

vi.mock("@/components/effects/material-surface", () => ({
  default: ({
    textureId,
    material,
    animated,
  }: {
    textureId: string
    material: MaterialConfig
    animated?: boolean
  }) =>
    createElement("div", {
      "data-texture": textureId,
      "data-amplitude":
        material.id === "burning" || material.id === "particles"
          ? material.params.amplitude
          : undefined,
      "data-animated": animated,
    }),
}))

vi.mock("@/components/settings/settings-views", async () => {
  const { default: MaterialPane } =
    await import("@/components/settings/personalization/material-pane")
  return {
    settingsViews: {
      "search-engines": () => null,
      "personalization-appearance": () => null,
      "personalization-material": MaterialPane,
    },
  }
})

beforeEach(() => {
  useThemeStore.setState({ settingsAppearance: undefined })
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

  expect(html).not.toContain("data-texture")
})

test("renders assigned materials on the settings window outside the material page", () => {
  useThemeStore.setState({
    settingsAppearance: {
      backgroundMaterial: "fair-isle",
      sidebarMaterial: "liquid-glass",
      controlMaterial: "particles",
      panelOpacity: 0,
      panelBlur: 12,
      panelTitleBackground: true,
    },
  })
  useSystemOverlayStore.getState().openSettings("personalization-appearance")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain(
    'data-settings-material-surface="background" data-material="fair-isle"'
  )
  expect(html).toContain(
    'data-settings-material-surface="sidebar" data-material="liquid-glass"'
  )
  expect(html).toContain('data-surface="window"')
  expect(html).toContain('data-surface-control-material=""')
  expect(html).toContain("--surface-control-image:url(")
  expect(html).toContain("--surface-panel-opacity:0%")
  expect(html).toContain("--surface-panel-blur:blur(12px)")
  expect(html).toContain("--surface-title-panel-opacity:65%")
  expect(html).toContain('data-surface-title-panels=""')
  expect(html).toContain("var(--popover) 60%, transparent")
  expect(html).not.toContain("backdrop-filter:")
})

test("renders the side panel with the settings panel opacity and blur when following", () => {
  useThemeStore.setState({
    settingsAppearance: {
      sidebarMaterial: "settings-panel",
      panelOpacity: 24,
      panelBlur: 9,
    },
  })
  useSystemOverlayStore.getState().openSettings("personalization-appearance")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain(
    'data-settings-material-surface="sidebar" data-material="settings-panel"'
  )
  // 侧栏面板材质复用作用域的面板填充，不再内联拼接颜色与模糊。
  expect(html).toMatch(
    /<div aria-hidden="true" data-settings-material-surface="sidebar" data-material="settings-panel" class="[^"]*\bsurface-panel\b/
  )
  expect(html).toContain("--surface-panel-opacity:24%")
  expect(html).toContain("--surface-panel-blur:blur(9px)")
  expect(html).not.toContain("color-mix(in oklab, var(--muted)")
  expect(html).not.toContain("data-surface-title-panels")
})

test("renders a blur-only background mask without tinting the material", () => {
  useThemeStore.setState({
    settingsAppearance: {
      backgroundMaterial: "burning",
      backgroundMask: { strength: 0, blur: 12 },
    },
  })
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain("data-settings-background-mask")
  expect(html).toContain("var(--popover) 0%, transparent")
  expect(html).toContain("backdrop-filter:blur(12px)")
})

test("applies independent parameters for the same material on different surfaces", () => {
  useThemeStore.setState({
    settingsAppearance: {
      backgroundMaterial: "particles",
      sidebarMaterial: "particles",
      controlMaterial: "particles",
      materialParameters: {
        background: { particles: 1.5 },
        sidebar: { particles: 0 },
        control: { particles: 0 },
      },
    },
  })
  useSystemOverlayStore.getState().openSettings("personalization-appearance")
  const html = renderToStaticMarkup(createElement(SettingsApplication, props))

  expect(html).toContain(
    'data-texture="settings-background" data-amplitude="1.5" data-animated="true"'
  )
  expect(html).toContain(
    'data-texture="settings-sidebar" data-amplitude="0" data-animated="false"'
  )
  expect(html).not.toContain("--surface-control-image")
  expect(html).not.toContain("data-surface-control-material")
})

test("ui-appearance material helpers detect overrides and clean parameter patches", () => {
  expect(hasSettingsPanelOverrides(undefined)).toBe(false)
  expect(
    hasSettingsPanelOverrides({
      panelOpacity: 65,
      panelBlur: 0,
      panelTitleBackground: false,
    })
  ).toBe(false)
  expect(hasSettingsPanelOverrides({ panelOpacity: 40 })).toBe(true)
  expect(hasSettingsPanelOverrides({ panelBlur: 8 })).toBe(true)
  expect(hasSettingsPanelOverrides({ panelTitleBackground: true })).toBe(true)

  expect(hasSettingsMaterialOverrides(undefined)).toBe(false)
  expect(
    hasSettingsMaterialOverrides({
      radius: "large",
      backgroundMaterial: "none",
      sidebarMaterial: "none",
      controlMaterial: "none",
    })
  ).toBe(false)
  expect(
    hasSettingsMaterialOverrides({ sidebarMaterial: "settings-panel" })
  ).toBe(true)
  expect(
    hasSettingsMaterialOverrides({
      materialParameters: { control: { burning: 0.5 } },
    })
  ).toBe(true)

  const added = patchSettingsMaterialParameters(undefined, "control", {
    burning: 0.8,
  })
  expect(added).toEqual({ control: { burning: 0.8 } })
  const updated = patchSettingsMaterialParameters(added, "background", {
    particles: 1.4,
  })
  expect(updated).toEqual({
    control: { burning: 0.8 },
    background: { particles: 1.4 },
  })
  const removedControl = patchSettingsMaterialParameters(updated, "control", {
    burning: undefined,
  })
  expect(removedControl).toEqual({ background: { particles: 1.4 } })
  expect(
    patchSettingsMaterialParameters(removedControl, "background", {
      particles: undefined,
    })
  ).toBeUndefined()

  useThemeStore.setState({
    settingsAppearance: {
      radius: "large",
      backgroundMaterial: "burning",
      backgroundMask: { strength: 20, blur: 4 },
      panelOpacity: 50,
    },
  })
  useThemeStore.getState().setSettingsAppearance(resetSettingsMaterialsPatch)
  expect(useThemeStore.getState().settingsAppearance).toMatchObject({
    radius: "large",
  })
  expect(
    hasSettingsMaterialOverrides(useThemeStore.getState().settingsAppearance)
  ).toBe(false)
})

test("SettingsMaterialOptions renders 4 surface tabs, material swatches, and inline controls when active", () => {
  const emptyHtml = renderToStaticMarkup(createElement(SettingsMaterialOptions))
  expect(emptyHtml).toContain("settings.material.surfaceLayers")
  expect(emptyHtml).toContain("settings.material.background")
  expect(emptyHtml).toContain("settings.material.sidebar")
  expect(emptyHtml).toContain("settings.material.settingsPanel")
  expect(emptyHtml).toContain("settings.material.control")
  expect(emptyHtml).toContain('role="radiogroup"')
  expect(emptyHtml).toContain('aria-checked="true"')
  expect(emptyHtml).toContain("disabled")
  expect(emptyHtml).not.toContain("settings.material.maskStrength")

  useThemeStore.setState({
    settingsAppearance: {
      backgroundMaterial: "fair-isle",
    },
  })
  const activeHtml = renderToStaticMarkup(
    createElement(SettingsMaterialOptions)
  )
  expect(activeHtml).toContain("settings.material.maskStrength")
  expect(activeHtml).toContain("settings.material.maskBlur")
  expect(activeHtml).toContain("settings.material.fairIsle.pattern")
  expect(
    activeHtml.match(
      /<button[^>]*title="settings\.material\.fairIsle\.reset"[^>]*>/
    )?.[0]
  ).toContain('disabled=""')
})

test("SettingsMaterialParametersFields gates Fair Isle and Liquid Glass reset on slot overrides", () => {
  const inheritedGlass = renderToStaticMarkup(
    createElement(SettingsMaterialParametersFields, {
      slot: "sidebar",
      material: "liquid-glass",
      appearance: { sidebarMaterial: "liquid-glass" },
      onPatch: () => {},
      onReset: () => {},
    })
  )
  expect(
    inheritedGlass.match(
      /<button[^>]*title="settings\.material\.liquidGlass\.reset"[^>]*>/
    )?.[0]
  ).toContain('disabled=""')

  const overriddenGlass = renderToStaticMarkup(
    createElement(SettingsMaterialParametersFields, {
      slot: "sidebar",
      material: "liquid-glass",
      appearance: {
        sidebarMaterial: "liquid-glass",
        materialParameters: {
          sidebar: {
            "liquid-glass": {
              ...materialRegistry["liquid-glass"].defaults,
              clarity: 60,
            },
          },
        },
      },
      onPatch: () => {},
      onReset: () => {},
    })
  )
  expect(
    overriddenGlass.match(
      /<button[^>]*title="settings\.material\.liquidGlass\.reset"[^>]*>/
    )?.[0]
  ).not.toContain('disabled=""')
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
