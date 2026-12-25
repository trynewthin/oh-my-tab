import { expect, test } from "vitest"
import { defaultConfig, homePatchSchema, configSchema } from "@/lib/data/config"
import { validateConfig } from "@/application/config-transfer"
import {
  cardScope,
  resolveCardFrame,
  type CardScope,
} from "@/lib/appearance/card-frame"
import { patchTabSizeStyle } from "@/lib/appearance/tab-size-style"
import { sanitizeHomeSettings } from "@/lib/home"

test("all bookmark sizes and folders inherit each frame property independently", () => {
  const config = defaultConfig()
  const home = config.home
  home.cardFrame = { radius: "large", border: "strong" }
  home.tabAppearance.shadow = "medium"
  home.squareTabAppearance.shadow = "medium"
  const scopes: CardScope[] = [
    "small",
    "medium",
    "square-small",
    "square-medium",
    "square-large",
    "folder",
    "component",
  ]
  for (const scope of scopes) {
    expect(resolveCardFrame(home, scope)).toEqual({
      radius: "large",
      border: "strong",
      shadow: "medium",
    })
  }
  home.tabSizeStyles = patchTabSizeStyle(home.tabSizeStyles, "square-large", {
    radius: "none",
    border: "none",
    fontSize: 30,
  })
  home.folderFrame = { border: "subtle" }
  home.folderShadow = "none"
  home.cardFrame = { radius: "medium", border: "medium" }
  const restored = configSchema.parse(JSON.parse(JSON.stringify(config))).home
  expect(resolveCardFrame(restored, "square-large")).toEqual({
    radius: "none",
    border: "none",
    shadow: "medium",
  })
  expect(resolveCardFrame(restored, "folder")).toEqual({
    radius: "medium",
    border: "subtle",
    shadow: "none",
  })
  expect(resolveCardFrame(restored, "small")).toEqual({
    radius: "medium",
    border: "medium",
    shadow: "medium",
  })
  expect(resolveCardFrame(restored, "component")).toEqual({
    radius: "medium",
    border: "medium",
    shadow: "medium",
  })
  expect(
    patchTabSizeStyle(restored.tabSizeStyles, "square-large", {
      radius: undefined,
    })
  ).toEqual({ "square-large": { border: "none", fontSize: 30 } })
})
test("old backups copy their visible UI levels once, retaining explicit shadows", () => {
  const legacy = JSON.parse(JSON.stringify(defaultConfig()))
  delete legacy.home.cardFrame
  delete legacy.home.folderFrame
  legacy.theme.uiRadius = "small"
  legacy.theme.uiBorder = "none"
  legacy.home.folderShadow = "large"
  const current = validateConfig(legacy)
  expect(resolveCardFrame(current.home, "folder")).toEqual({
    radius: "small",
    border: "none",
    shadow: "large",
  })
  current.theme.uiRadius = "large"
  current.theme.uiBorder = "strong"
  expect(validateConfig(current).home.cardFrame).toEqual({
    radius: "small",
    border: "none",
  })
  expect(legacy.home.cardFrame).toBeUndefined()
})
test("invalid frame choices cannot enter backups or patches", () => {
  for (const patch of [
    { cardFrame: { radius: "small", border: "wide" } },
    { folderFrame: { radius: 12 } },
    { folderFrame: { unknown: true } },
    { tabSizeStyles: { "square-small": { radius: "sharp" } } },
    { tabSizeStyles: { medium: { border: "dashed" } } },
  ]) {
    const config = defaultConfig()
    const input = { ...config.home, ...patch }
    expect(homePatchSchema.safeParse(patch).success).toBe(false)
    expect(() => validateConfig({ ...config, home: input })).toThrow()
    expect(sanitizeHomeSettings(input).cardFrame).toEqual(config.home.cardFrame)
  }
})

test("card-framed components map to the unified component scope while frameless components stay exempt", () => {
  for (const kind of [
    "workday",
    "pomodoro",
    "countdown",
    "note",
    "weather",
    "photo",
    "rss",
    "world-clock",
    "calendar",
    "todo",
    "template",
    "button-slot",
    "button",
    "search-minimal",
  ]) {
    expect(cardScope({ kind }), kind).toBe("component")
  }
  for (const kind of ["clock", "dot-canvas", "ecosystem"]) {
    expect(cardScope({ kind }), kind).toBeUndefined()
  }
  expect(cardScope({ kind: "folder" })).toBe("folder")
  expect(cardScope({ kind: "tab", size: "square-large" })).toBe("square-large")
})
