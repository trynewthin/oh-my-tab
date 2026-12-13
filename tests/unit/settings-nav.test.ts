import { afterEach, describe, expect, test, vi } from "vitest"
import {
  availableSettingsNav,
  collectSettingsRoutes,
  resolveSettingsSection,
  settingsIcons,
} from "@/components/settings/settings-routes"
import {
  defaultSettingsSection,
  isSettingsSection,
  settingsNav,
  settingsSections,
} from "@/lib/settings-sections"

describe("settings nav routes", () => {
  afterEach(() => vi.unstubAllGlobals())

  test.each([
    ["chrome-extension:", "popup.html", true],
    ["chrome-extension:", undefined, false],
    ["https:", "popup.html", false],
  ])(
    "guards Popup appearance on %s with manifest popup %s",
    (protocol, popup, available) => {
      vi.stubGlobal("location", { protocol })
      vi.stubGlobal("chrome", {
        runtime: { getManifest: () => ({ action: { default_popup: popup } }) },
      })
      const navigation = availableSettingsNav()
      const ids = collectSettingsRoutes(navigation).map(({ route }) => route.id)
      if (available) {
        expect(ids[ids.indexOf("home-top") + 1]).toBe("popup-appearance")
      } else {
        expect(ids).not.toContain("popup-appearance")
      }
      expect(resolveSettingsSection("popup-appearance", navigation)).toBe(
        available ? "popup-appearance" : defaultSettingsSection
      )
    }
  )

  test("navigation defines unique leaf IDs and an available default", () => {
    const ids = collectSettingsRoutes().map(({ route }) => route.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(isSettingsSection(defaultSettingsSection)).toBe(true)
    expect(settingsSections).toEqual(ids)
    for (const id of ids) expect(isSettingsSection(id)).toBe(true)
  })

  test("only global styles and materials are available for Settings appearance", () => {
    expect(isSettingsSection("settings-appearance")).toBe(false)
    expect(isSettingsSection("personalization-appearance")).toBe(true)
    expect(isSettingsSection("personalization-material")).toBe(true)
  })

  test("card styles groups general, size-specific and folder routes", () => {
    expect(isSettingsSection("personalization-tabs-square")).toBe(false)
    const personalization = settingsNav.find(
      (node) => node.id === "personalization"
    )
    const tabsNode = personalization?.children?.find(
      (node) => node.id === "personalization-tabs"
    )
    expect(tabsNode).toMatchObject({
      id: "personalization-tabs",
      labelKey: "settings.nav.personalizationTabs",
      icon: "cards",
    })
    expect(tabsNode?.submenu?.map((route) => route.id)).toEqual([
      "personalization-tabs",
      "personalization-tabs-square-small",
      "personalization-tabs-square-medium",
      "personalization-tabs-small",
      "personalization-tabs-medium",
      "personalization-tabs-square-large",
      "personalization-folders",
    ])
  })

  test("materials groups all tunable base materials in its submenu", () => {
    const personalization = settingsNav.find(
      (node) => node.id === "personalization"
    )
    const materialNode = personalization?.children?.find(
      (node) => node.id === "personalization-material"
    )
    expect(materialNode).toMatchObject({
      id: "personalization-material",
      labelKey: "settings.nav.personalizationMaterial",
      icon: "stack",
    })
    expect(materialNode?.submenu?.map((route) => route.id)).toEqual([
      "personalization-material",
      "personalization-material-burning-v2",
      "personalization-material-topo-contour",
      "personalization-material-sun-caustics",
      "personalization-material-liquid-glass",
      "personalization-material-fair-isle",
    ])
    expect(materialNode?.submenu?.map((route) => route.materialStyle)).toEqual([
      "burning",
      "burning-v2",
      "topo-contour",
      "sun-caustics",
      "liquid-glass",
      "fair-isle",
    ])
  })

  test("nav icons are registered", () => {
    const visit = (node: (typeof settingsNav)[number]) => {
      if (node.icon) expect(node.icon in settingsIcons).toBe(true)
      node.children?.forEach(visit)
    }
    settingsNav.forEach(visit)
  })
})
