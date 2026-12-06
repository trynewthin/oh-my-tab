export type SystemActionSurface =
  "grid-button" | "quick-bar" | "more-actions" | "context-menu"

type SystemActionDefinition = {
  labelKey: string
  activeLabelKey?: string
  /** 当前可用的入口集合。 */
  surfaces: readonly SystemActionSurface[]
  /** 仅用于兼容历史备份/布局校验的已下线入口，不向用户提供新建或执行。 */
  legacySurfaces?: readonly SystemActionSurface[]
}

// IDs persist in saved layouts and backups; never rename existing ones.
export const systemActionRegistry = {
  "toggle-theme": {
    labelKey: "shell.systemActions.toggleTheme",
    surfaces: ["grid-button", "quick-bar", "more-actions"],
  },
  "add-tab": {
    labelKey: "shell.systemActions.addTab",
    surfaces: ["grid-button", "quick-bar", "more-actions", "context-menu"],
  },
  "add-folder": {
    labelKey: "shell.systemActions.addFolder",
    surfaces: ["context-menu"],
    legacySurfaces: ["grid-button", "quick-bar", "more-actions"],
  },
  "open-components": {
    labelKey: "shell.systemActions.openComponents",
    surfaces: ["grid-button", "quick-bar", "more-actions", "context-menu"],
  },
  "tidy-grid": {
    labelKey: "shell.systemActions.tidyGrid",
    surfaces: ["grid-button", "quick-bar", "more-actions"],
  },
  "toggle-selection": {
    labelKey: "shell.systemActions.toggleSelection",
    activeLabelKey: "shell.moreActions.batchOn",
    surfaces: ["grid-button", "quick-bar", "more-actions"],
  },
  "toggle-edit": {
    labelKey: "shell.systemActions.toggleEdit",
    activeLabelKey: "shell.moreActions.editOn",
    surfaces: [],
    legacySurfaces: ["grid-button", "quick-bar", "more-actions"],
  },
  "open-settings": {
    labelKey: "shell.systemActions.openSettings",
    surfaces: ["grid-button", "quick-bar", "context-menu"],
  },
} as const satisfies Record<string, SystemActionDefinition>

export type SystemActionId = keyof typeof systemActionRegistry

export function isSystemActionId(value: unknown): value is SystemActionId {
  return typeof value === "string" && Object.hasOwn(systemActionRegistry, value)
}

export function isActiveSystemActionOnSurface(
  value: unknown,
  surface: SystemActionSurface
): value is SystemActionId {
  return (
    isSystemActionId(value) &&
    (
      systemActionRegistry[value].surfaces as readonly SystemActionSurface[]
    ).includes(surface)
  )
}

/** 校验某动作 ID 是否允许出现在该入口的数据结构中（含历史兼容入口）。 */
export function isSystemActionOnSurface(
  value: unknown,
  surface: SystemActionSurface
): value is SystemActionId {
  if (!isSystemActionId(value)) return false
  const definition: SystemActionDefinition = systemActionRegistry[value]
  return (
    definition.surfaces.includes(surface) ||
    Boolean(definition.legacySurfaces?.includes(surface))
  )
}

export function isActiveSystemAction(value: unknown): value is SystemActionId {
  return (
    isSystemActionId(value) && systemActionRegistry[value].surfaces.length > 0
  )
}

export function systemActionIdsFor(
  surface: SystemActionSurface
): SystemActionId[] {
  return (Object.keys(systemActionRegistry) as SystemActionId[]).filter((id) =>
    isActiveSystemActionOnSurface(id, surface)
  )
}

export function systemActionStatus(
  action: SystemActionId,
  state: { canTidy: boolean; selecting: boolean },
  surface?: SystemActionSurface
): { disabled: boolean; pressed?: boolean } {
  if (
    surface
      ? !isActiveSystemActionOnSurface(action, surface)
      : !isActiveSystemAction(action)
  )
    return { disabled: true }
  if (action === "tidy-grid") return { disabled: !state.canTidy }
  if (action === "toggle-selection")
    return { disabled: false, pressed: state.selecting }
  return { disabled: false }
}
