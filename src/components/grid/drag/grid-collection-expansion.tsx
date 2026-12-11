import { useDndContext } from "@dnd-kit/core"
import CollectionExpansion, {
  type CollectionExpansionProps,
} from "@/components/grid/shared/collection-expansion"

export default function GridCollectionExpansion(
  props: CollectionExpansionProps
) {
  const { active } = useDndContext()
  return <CollectionExpansion {...props} dragActive={!!active} />
}
