import {
  defaultSettingsPanelOpacity,
  defaultUiAppearance,
  type UiAppearanceOverrides,
  type UiDepth,
  type UiRadius,
} from "@/lib/appearance/ui-appearance"

/**
 * 表面作用域角色。
 * - root：文档根，承载全局外观；
 * - home / home-search：主页及其搜索区，只影响内联后代，不改变 Portal 浮层；
 * - window / preview / popup：独立表面，其外观会透传给内部打开的 Portal 浮层。
 */
export const surfaceRoles = [
  "root",
  "home",
  "home-search",
  "window",
  "preview",
  "popup",
] as const

export type SurfaceRole = (typeof surfaceRoles)[number]

/** 一个作用域可覆写的全部外观参数；未设置的项沿用外层作用域。 */
export type SurfaceOverrides = UiAppearanceOverrides & {
  panelOpacity?: number
  panelBlur?: number
  panelTitleBackground?: boolean
  /** 控件材质的 CSS background-image 值；"none" 表示显式关闭控件材质。 */
  controlImage?: string
  accent?: string
}

export type SurfaceScopeInput = SurfaceOverrides & {
  surface: SurfaceRole
  /** 隔离作用域：不继承外层的控件材质与面板透明度/模糊。 */
  isolated?: boolean
}

export type SurfaceAttributes = {
  "data-surface": SurfaceRole
  "data-surface-isolated"?: ""
  "data-surface-title-panels"?: "" | "off"
  "data-surface-control-material"?: ""
  "data-surface-border-emphasis"?: ""
  "data-ui-radius"?: UiRadius
  "data-ui-border"?: UiDepth
  "data-ui-shadow"?: UiDepth
}

export type SurfaceVariable =
  | "--surface-panel-opacity"
  | "--surface-panel-blur"
  | "--surface-title-panel-opacity"
  | "--surface-control-image"
  | "--surface-accent"

export type SurfaceVariables = Partial<Record<SurfaceVariable, string>>

export type ResolvedSurfaceScope = {
  attributes: SurfaceAttributes
  variables: SurfaceVariables
}

const overrideKeys = [
  "radius",
  "border",
  "shadow",
  "panelOpacity",
  "panelBlur",
  "panelTitleBackground",
  "controlImage",
  "accent",
] as const satisfies readonly (keyof SurfaceOverrides)[]

// 隔离作用域需要丢弃的外层材质参数；几何（圆角/边框/阴影）与强调色仍可继承。
const materialKeys = [
  "panelOpacity",
  "panelBlur",
  "panelTitleBackground",
  "controlImage",
] as const satisfies readonly (keyof SurfaceOverrides)[]

/** 去掉值为 undefined 的覆写，避免展开时把外层已有的值清空。 */
export function definedSurfaceOverrides(
  overrides: SurfaceOverrides = {}
): SurfaceOverrides {
  const defined: Record<string, unknown> = {}
  for (const key of overrideKeys)
    if (overrides[key] !== undefined) defined[key] = overrides[key]
  return defined as SurfaceOverrides
}

/** 合并父子作用域覆写；隔离时先丢弃父级的材质与面板参数。 */
export function mergeSurfaceOverrides(
  parent: SurfaceOverrides | undefined,
  own: SurfaceOverrides,
  isolated = false
): SurfaceOverrides {
  const base = { ...definedSurfaceOverrides(parent) }
  if (isolated) for (const key of materialKeys) delete base[key]
  return { ...base, ...definedSurfaceOverrides(own) }
}

/** 是否把本作用域的外观透传给内部的 Portal 浮层。 */
export function surfacePropagatesToPortals(surface: SurfaceRole): boolean {
  return surface === "window" || surface === "preview" || surface === "popup"
}

function percent(value: number) {
  return `${Math.min(100, Math.max(0, value))}%`
}

/**
 * 计算作用域应挂载的 data 属性与 CSS 变量。
 * 这是面板透明度、模糊与控件材质字符串的唯一来源；颜色混合公式只在 CSS 中定义一次。
 */
export function resolveSurfaceScope({
  surface,
  isolated = false,
  ...input
}: SurfaceScopeInput): ResolvedSurfaceScope {
  const overrides = definedSurfaceOverrides(input)
  // root 与 home-search 总是落地完整档位：前者是全局起点，后者要在任何外层下还原全局配置。
  const geometryDefault =
    surface === "root" || surface === "home-search"
      ? defaultUiAppearance
      : undefined
  // 主页使用固定的中档边框与阴影，圆角由 CSS 中的主页令牌决定。
  const depthDefault =
    surface === "home" ? defaultUiAppearance : geometryDefault
  const radius = overrides.radius ?? geometryDefault
  const border = overrides.border ?? depthDefault
  const shadow = overrides.shadow ?? depthDefault

  const attributes: SurfaceAttributes = { "data-surface": surface }
  if (isolated) attributes["data-surface-isolated"] = ""
  if (radius) attributes["data-ui-radius"] = radius
  if (border) attributes["data-ui-border"] = border
  if (shadow) attributes["data-ui-shadow"] = shadow
  // 主页搜索区在可见边框上叠加前景色强调；无边框时不挂载，避免透明边框被染色。
  if (surface === "home-search" && border !== "none")
    attributes["data-surface-border-emphasis"] = ""

  const variables: SurfaceVariables = {}
  const panelOpacity =
    overrides.panelOpacity ??
    (isolated ? defaultSettingsPanelOpacity : undefined)
  if (panelOpacity !== undefined)
    variables["--surface-panel-opacity"] = percent(panelOpacity)
  if (overrides.panelBlur !== undefined || isolated)
    variables["--surface-panel-blur"] = overrides.panelBlur
      ? `blur(${overrides.panelBlur}px)`
      : "none"
  if (overrides.panelTitleBackground !== undefined)
    attributes["data-surface-title-panels"] = overrides.panelTitleBackground
      ? ""
      : "off"
  if (overrides.panelTitleBackground || isolated)
    variables["--surface-title-panel-opacity"] = percent(
      Math.max(defaultSettingsPanelOpacity, overrides.panelOpacity ?? 0)
    )
  const controlImage = overrides.controlImage ?? (isolated ? "none" : undefined)
  if (controlImage !== undefined) {
    variables["--surface-control-image"] = controlImage
    if (controlImage !== "none")
      attributes["data-surface-control-material"] = ""
  }
  if (overrides.accent) variables["--surface-accent"] = overrides.accent

  return { attributes, variables }
}
