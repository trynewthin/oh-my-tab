import { expect, test } from "vitest"
import {
  defaultConfig,
  homePatchSchema,
  homeSchema,
  patchHomeSettings,
} from "@/lib/data/config"
import {
  defaultIconProtection,
  iconEdgeFilter,
} from "@/lib/appearance/icon-protection"
import { resetAllTabStyles, sanitizeHomeSettings } from "@/lib/home"

test("older settings retain the original contrast protection and invalid imports are rejected", () => {
  const home = defaultConfig().home
  const legacy = { ...home, iconProtection: undefined }
  expect(homeSchema.parse(legacy).iconProtection).toEqual(defaultIconProtection)
  expect(sanitizeHomeSettings(legacy).iconProtection).toEqual(
    defaultIconProtection
  )
  for (const patch of [
    { enabled: 1 },
    { effect: "bad" },
    { intensity: 0 },
    { intensity: 101 },
    { intensity: 1.5 },
  ]) {
    const iconProtection = { ...defaultIconProtection, ...patch }
    expect(homePatchSchema.safeParse({ iconProtection }).success).toBe(false)
    expect(sanitizeHomeSettings({ iconProtection }).iconProtection).toEqual(
      defaultIconProtection
    )
  }
  const iconProtection = {
    enabled: false,
    effect: "blur" as const,
    intensity: 45,
  }
  const configured = patchHomeSettings(home, { iconProtection })
  expect(
    patchHomeSettings(configured, { gridScale: 1.2 }).iconProtection
  ).toEqual(iconProtection)
  expect(
    patchHomeSettings(configured, resetAllTabStyles()).iconProtection
  ).toEqual(defaultIconProtection)
})

test("protection targets low-contrast edges only and fades without blurring the icon", () => {
  const background = { color: "#ffffff", themed: false }
  const off = { ...defaultIconProtection, enabled: false }
  expect(iconEdgeFilter(1, background, off)).toBeUndefined()
  for (const effect of ["outline", "blur"] as const) {
    const settings = { ...defaultIconProtection, effect }
    expect(iconEdgeFilter(0, background, settings)).toBeUndefined()
    const filter = iconEdgeFilter(1, background, settings)
    expect(filter).toContain("drop-shadow")
    expect(filter).not.toContain("blur(")
    expect(
      iconEdgeFilter(1, background, { ...settings, intensity: 20 })
    ).not.toBe(filter)
  }
})
