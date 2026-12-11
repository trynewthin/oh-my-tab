import { createContext, useContext, useMemo, type CSSProperties } from "react"
import {
  resolveSurfaceScope,
  type ResolvedSurfaceScope,
  type SurfaceOverrides,
  type SurfaceRole,
  type SurfaceVariables,
} from "@/lib/appearance/surface-scope"
import {
  defaultUiAppearance,
  type UiDepth,
  type UiRadius,
} from "@/lib/appearance/ui-appearance"
import { useThemeStore } from "@/stores/theme-store"

/** 最近一个会透传给 Portal 的作用域，overrides 已与所有外层合并。 */
export type SurfaceScopeState = {
  surface: SurfaceRole
  isolated: boolean
  overrides: SurfaceOverrides
}

export const SurfaceScopeContext = createContext<SurfaceScopeState | undefined>(
  undefined
)

export type SurfaceScopeSnapshot = SurfaceScopeState & ResolvedSurfaceScope

/** 读取当前作用域，并解析出 Portal 浮层需要挂载的属性与变量。 */
export function useSurfaceScope(): SurfaceScopeSnapshot | undefined {
  const state = useContext(SurfaceScopeContext)
  return useMemo(
    () =>
      state && {
        ...state,
        ...resolveSurfaceScope({
          surface: state.surface,
          isolated: state.isolated,
          ...state.overrides,
        }),
      },
    [state]
  )
}

type SurfaceStyle<State> =
  CSSProperties | ((state: State) => CSSProperties | undefined) | undefined

/** 把作用域变量合并到样式里，兼容 Base UI 的函数式 style。 */
export function mergeSurfaceStyle<State>(
  variables: SurfaceVariables | undefined,
  style: SurfaceStyle<State>
): SurfaceStyle<State> {
  if (!variables || Object.keys(variables).length === 0) return style
  if (typeof style === "function")
    return (state: State) => ({ ...variables, ...style(state) })
  return { ...variables, ...style }
}

/** Portal 浮层统一使用：继承打开它的作用域外观，而非 DOM 位置上的外观。 */
export function useSurfacePortalProps<State>(style?: SurfaceStyle<State>) {
  const scope = useSurfaceScope()
  return {
    ...scope?.attributes,
    style: mergeSurfaceStyle(scope?.variables, style),
  }
}

/** 全局外观配置（已补全默认档位），供需要还原全局样式的作用域使用。 */
export function useGlobalUiAppearance(): {
  radius: UiRadius
  border: UiDepth
  shadow: UiDepth
} {
  const radius = useThemeStore((state) => state.uiRadius ?? defaultUiAppearance)
  const border = useThemeStore((state) => state.uiBorder ?? defaultUiAppearance)
  const shadow = useThemeStore((state) => state.uiShadow ?? defaultUiAppearance)
  return useMemo(() => ({ radius, border, shadow }), [radius, border, shadow])
}
