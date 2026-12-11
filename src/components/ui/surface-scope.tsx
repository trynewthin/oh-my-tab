import {
  useContext,
  useMemo,
  type ComponentProps,
  type CSSProperties,
  type ReactElement,
} from "react"
import {
  definedSurfaceOverrides,
  mergeSurfaceOverrides,
  resolveSurfaceScope,
  surfacePropagatesToPortals,
  type SurfaceAttributes,
  type SurfaceOverrides,
  type SurfaceRole,
} from "@/lib/appearance/surface-scope"
import { SurfaceScopeContext } from "@/components/ui/surface-scope-context"

export type SurfaceHostProps = Omit<ComponentProps<"div">, "ref"> &
  SurfaceAttributes

type SurfaceScopeProps = SurfaceOverrides &
  ComponentProps<"div"> & {
    surface: SurfaceRole
    isolated?: boolean
    /** 自定义宿主元素（如 main、DialogContent）；默认渲染 div。 */
    render?: (props: SurfaceHostProps) => ReactElement
  }

/**
 * 表面作用域：在宿主元素上挂载 data-surface-* 属性与 CSS 变量，
 * 并把外观提供给内部的 Portal 浮层（Dialog、Popover、Select 等）。
 */
export default function SurfaceScope({
  surface,
  isolated = false,
  radius,
  border,
  shadow,
  panelOpacity,
  panelBlur,
  panelTitleBackground,
  controlImage,
  accent,
  render,
  style,
  ref,
  ...props
}: SurfaceScopeProps) {
  const parent = useContext(SurfaceScopeContext)
  const { attributes, variables } = resolveSurfaceScope({
    surface,
    isolated,
    radius,
    border,
    shadow,
    panelOpacity,
    panelBlur,
    panelTitleBackground,
    controlImage,
    accent,
  })
  const state = useMemo(() => {
    // 主页类作用域只作用于内联后代，Portal 浮层仍沿用外层作用域。
    if (!surfacePropagatesToPortals(surface)) return parent
    const own: SurfaceOverrides = definedSurfaceOverrides({
      radius,
      border,
      shadow,
      panelOpacity,
      panelBlur,
      panelTitleBackground,
      controlImage,
      accent,
    })
    return {
      surface,
      isolated: isolated || Boolean(parent?.isolated),
      overrides: mergeSurfaceOverrides(parent?.overrides, own, isolated),
    }
  }, [
    parent,
    surface,
    isolated,
    radius,
    border,
    shadow,
    panelOpacity,
    panelBlur,
    panelTitleBackground,
    controlImage,
    accent,
  ])
  const hasStyle = Object.keys(variables).length > 0 || style !== undefined
  const host: SurfaceHostProps = {
    ...props,
    ...attributes,
    style: hasStyle ? ({ ...variables, ...style } as CSSProperties) : undefined,
  }

  return (
    <SurfaceScopeContext.Provider value={state}>
      {render ? render(host) : <div ref={ref} {...host} />}
    </SurfaceScopeContext.Provider>
  )
}
