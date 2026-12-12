import { expect, test } from "vitest"
import {
  defaultConfig,
  homePatchSchema,
  homeSchema,
  patchHomeSettings,
} from "@/lib/data/config"
import {
  iconEdgeEffect,
  iconProtectionEffects,
} from "@/lib/appearance/icon-protection"
import { resetAllTabStyles, sanitizeHomeSettings } from "@/lib/home"

test("icon effects default to progressive blur and preserve deliberate selections", () => {
  const home = defaultConfig().home
  expect(home.iconProtection).toBe("blur")
  for (const [stored, expected] of [
    [undefined, "blur"],
    [{ enabled: true, effect: "outline", intensity: 100 }, "blur"],
    [{ enabled: true, effect: "blur", intensity: 40 }, "blur"],
    [{ enabled: true, effect: "outline", intensity: 60 }, "outline"],
    [{ enabled: false, effect: "blur", intensity: 45 }, "off"],
    ...iconProtectionEffects.map((mode) => [mode, mode]),
  ]) {
    const raw = { ...home, iconProtection: stored }
    expect(homeSchema.parse(raw).iconProtection).toBe(expected)
    expect(sanitizeHomeSettings(raw).iconProtection).toBe(expected)
  }
  for (const invalid of [
    "unknown",
    null,
    { enabled: true, effect: "blur", intensity: -1 },
    { enabled: 1, effect: "outline", intensity: 100 },
  ]) {
    expect(homePatchSchema.safeParse({ iconProtection: invalid }).success).toBe(
      false
    )
    expect(
      sanitizeHomeSettings({ iconProtection: invalid }).iconProtection
    ).toBe("blur")
  }
  const off = patchHomeSettings(home, { iconProtection: "off" })
  expect(patchHomeSettings(off, { gridScale: 1.2 }).iconProtection).toBe("off")
  expect(patchHomeSettings(off, resetAllTabStyles()).iconProtection).toBe(
    "blur"
  )
})

test("contrast sets the strength and textured backgrounds retain a blur at high contrast", () => {
  const white = { color: "#ffffff", themed: false }
  expect(iconEdgeEffect(1, white, "off")).toBeUndefined()
  expect(iconEdgeEffect(1, white, "outline")?.filter).toContain("drop-shadow")
  expect(iconEdgeEffect(0, white, "outline")).toBeUndefined()
  expect(iconEdgeEffect(0, white, "blur")).toBeUndefined()
  const texture = { ...white, textured: true }
  const strong = iconEdgeEffect(1, texture, "blur")
  const faint = iconEdgeEffect(0, texture, "blur")
  expect(strong?.mode).toBe("blur")
  expect(strong?.filter).toBeUndefined()
  expect(faint?.light).toBeGreaterThan(0)
  expect(strong?.light).toBeGreaterThan(faint!.light!)
})
