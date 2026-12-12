import { useMemo } from "react"
import { useHomeGridGeometry } from "@/hooks/use-home-grid-geometry"
import { expandedBounds } from "@/components/grid/shared/collection-flip-animator"
import { MaterialScaleContext } from "@/components/effects/material-scale-context"
import { useDndContext } from "@dnd-kit/core"
import CollectionExpansion, {
  type CollectionExpansionProps,
} from "@/components/grid/shared/collection-expansion"

export default function GridCollectionExpansion(
  props: CollectionExpansionProps
) {
  const { active } = useDndContext()
  const { viewportWidth, viewportHeight, scale } = useHomeGridGeometry()
  const bounds = useMemo(
    () => expandedBounds(viewportWidth, viewportHeight, scale),
    [viewportWidth, viewportHeight, scale]
  )
  return (
    <MaterialScaleContext value={bounds.detailScale}>
      <CollectionExpansion {...props} bounds={bounds} dragActive={!!active} />
    </MaterialScaleContext>
  )
}
