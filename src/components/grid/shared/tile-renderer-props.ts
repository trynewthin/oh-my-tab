import type { BurningFrameScope } from "@/components/effects/burning-clock"
import type { GridItem, TabEntry, TodoTask } from "@/lib/grid/types"

export type TileRendererProps = {
  item: GridItem
  onOpen: () => void
  preview?: boolean
  effectScope?: BurningFrameScope
  sample?: boolean
  compactTab?: boolean
  folderTabs?: TabEntry[]
  todoTasks?: TodoTask[]
  editing?: boolean
  onAddControl?: () => void
  onRemoveControl?: (controlId: string, anchor: HTMLElement) => void
}
