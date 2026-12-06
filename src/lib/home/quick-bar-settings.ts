import { z } from "zod"
import {
  defaultQuickBar,
  MAX_QUICK_CONTROLS_PER_SIDE,
  normalizeQuickSite,
  sanitizeQuickBarConfig,
  validQuickBarConfig,
  type QuickBarConfig,
  type QuickBarControl,
  type QuickBarSide,
} from "@/lib/quick-bar"
import {
  isActiveSystemAction,
  isSystemActionOnSurface,
  type SystemActionId,
} from "@/lib/system-actions"

export { placeQuickControl } from "@/lib/quick-bar"

export const quickBarFields = {
  quickBar: z.custom<QuickBarConfig>(validQuickBarConfig),
}

export function sanitizeQuickBarSettings(saved: { quickBar?: unknown } | null) {
  return {
    quickBar:
      saved?.quickBar === undefined
        ? defaultQuickBar()
        : sanitizeQuickBarConfig(saved.quickBar),
  }
}

function appendQuickControl(
  config: QuickBarConfig,
  side: QuickBarSide,
  control: QuickBarControl
): QuickBarConfig {
  return {
    ...config,
    [side]: [...config[side], control].slice(0, MAX_QUICK_CONTROLS_PER_SIDE),
  }
}

export function addQuickSystemControl(
  config: QuickBarConfig,
  side: QuickBarSide,
  id: string,
  action: SystemActionId
) {
  if (
    !isActiveSystemAction(action) ||
    !isSystemActionOnSurface(action, "quick-bar")
  )
    return null
  return appendQuickControl(config, side, { id, kind: "system", action })
}

export function addQuickSiteControl(
  config: QuickBarConfig,
  side: QuickBarSide,
  id: string,
  name: string,
  url: string
) {
  const site = normalizeQuickSite(name, url)
  return site && appendQuickControl(config, side, { id, kind: "site", ...site })
}

export function updateQuickSiteControl(
  config: QuickBarConfig,
  id: string,
  name: string,
  url: string
): QuickBarConfig | null {
  const site = normalizeQuickSite(name, url)
  if (!site) return null
  const update = (control: QuickBarControl): QuickBarControl =>
    control.id === id && control.kind === "site"
      ? { ...control, ...site }
      : control
  return {
    ...config,
    left: config.left.map(update),
    right: config.right.map(update),
  }
}

export function removeQuickControl(
  config: QuickBarConfig,
  id: string
): QuickBarConfig {
  return {
    ...config,
    left: config.left.filter((control) => control.id !== id),
    right: config.right.filter((control) => control.id !== id),
  }
}
