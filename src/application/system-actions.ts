import { tidyGrid } from "@/application/grid/layout"
import type { SettingsSection } from "@/lib/settings-sections"
import type { SystemActionId } from "@/lib/system-actions"
import { useGridSelectionStore } from "@/stores/grid-selection-store"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"
import { useThemeStore } from "@/stores/theme-store"

export type SystemActionRequest =
  SystemActionId | { id: "open-settings"; section: SettingsSection }

function assertNever(action: never): never {
  throw new Error(`Unhandled system action: ${String(action)}`)
}

export function runSystemAction(request: SystemActionRequest) {
  if (typeof request !== "string") {
    useSystemOverlayStore.getState().openSettings(request.section)
    return
  }

  switch (request) {
    case "toggle-theme": {
      const { theme, setTheme } = useThemeStore.getState()
      const dark =
        typeof document === "undefined"
          ? theme === "dark"
          : document.documentElement.classList.contains("dark")
      setTheme(dark ? "light" : "dark")
      return
    }
    case "tidy-grid":
      tidyGrid()
      return
    case "toggle-selection":
      useGridSelectionStore.getState().toggleMode()
      return
    case "toggle-edit":
      // Retained only so historical controls remain readable.
      return
    case "add-folder":
      useSystemOverlayStore.getState().open("add-folder")
      return
    case "open-settings":
      useSystemOverlayStore.getState().openSettings()
      return
    case "open-components":
      useSystemOverlayStore.getState().open("components")
      return
    case "add-tab":
      useSystemOverlayStore.getState().open("add-tab")
      return
  }
  return assertNever(request)
}
