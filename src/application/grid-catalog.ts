import { blankDots, canvasDimensions } from "@/lib/grid/dot-canvas-data"
import {
  componentDefaultName,
  getComponentDefinition,
  getComponentSizeOptions,
  type CatalogComponentKind,
  type GridItemSize,
} from "@/lib/grid/registry"
import { i18n } from "@/i18n"
import { createUtilityWidget } from "@/lib/widgets/model"
import {
  isUtilityWidgetKind,
  type UtilityWidgetKind,
  type UtilityWidgetSize,
} from "@/lib/grid/utility-types"
import type { GridItem } from "@/lib/grid/types"

type CreatableComponentKind = CatalogComponentKind | UtilityWidgetKind

export function createCatalogComponent(
  kind: CreatableComponentKind,
  requestedSize?: GridItemSize
): Extract<GridItem, { kind: CreatableComponentKind }> {
  const definition = getComponentDefinition(kind)
  const sizes = getComponentSizeOptions(kind, "catalog")
  const size =
    sizes.find((entry) => entry.value === requestedSize)?.value ??
    definition.defaultSize
  const shared = {
    id: crypto.randomUUID(),
    // 创建时翻译名称，后续切换语言时保留已保存的名称。
    name: componentDefaultName(kind, (key) => i18n.t(key)),
    color: definition.defaultColor,
  }

  if (isUtilityWidgetKind(kind))
    return createUtilityWidget(kind, {
      ...shared,
      size: size as UtilityWidgetSize,
    })

  if (kind === "search-minimal")
    return {
      ...shared,
      kind,
      size: size as Extract<GridItem, { kind: "search-minimal" }>["size"],
    }
  if (kind === "button")
    return { ...shared, kind, size: "small", action: "toggle-theme" }
  if (kind === "button-slot")
    return {
      ...shared,
      kind,
      size: size as Extract<GridItem, { kind: "button-slot" }>["size"],
      controls: [],
    }

  if (kind === "todo") return { ...shared, kind, size: "large", tasks: [] }
  if (kind === "calendar")
    return {
      ...shared,
      kind,
      size: size as Extract<GridItem, { kind: "calendar" }>["size"],
    }
  if (kind === "ecosystem")
    return {
      ...shared,
      kind,
      size: "large",
      species: "flowers",
      plants: [],
    }

  if (kind === "dot-canvas") {
    const dotSize = size as Extract<GridItem, { kind: "dot-canvas" }>["size"]
    const dimensions = canvasDimensions(dotSize)
    return {
      ...shared,
      kind,
      size: dotSize,
      pixels: blankDots(dimensions.columns, dimensions.rows),
      pixelColumns: dimensions.columns,
    }
  }
  kind satisfies never
  throw new Error(`Unhandled kind: ${String(kind)}`)
}
