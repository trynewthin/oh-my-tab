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

  test("tabs settings is a single direct leaf under personalization", () => {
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
    expect(tabsNode?.children).toBeUndefined()
  })

  test("nav icons are registered", () => {
    const visit = (node: (typeof settingsNav)[number]) => {
      if (node.icon) expect(node.icon in settingsIcons).toBe(true)
      node.children?.forEach(visit)
    }
    settingsNav.forEach(visit)
  })
})
