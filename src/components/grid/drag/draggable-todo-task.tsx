import { useCallback, useRef } from "react"
import TodoTaskRow, {
  type TodoTaskRowProps,
} from "@/components/grid/tiles/todo/task-row"
import { useDraggable } from "@dnd-kit/core"
import type { TodoTaskDragData } from "./drag-types"

export default function DraggableTodoTask({
  id,
  todoId,
  surface,
  sortable,
  stacked,
  className,
  style,
  done,
  children,
}: TodoTaskRowProps) {
  const node = useRef<HTMLDivElement | null>(null)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `todo-task:${surface}:${todoId}:${id}`,
    disabled: !sortable,
    data: {
      type: "todo-task",
      taskId: id,
      todoId,
      surface,
      getElement: () => node.current,
    } satisfies TodoTaskDragData,
  })
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      node.current = element
      setNodeRef(element)
    },
    [setNodeRef]
  )
  return (
    <TodoTaskRow
      ref={ref}
      id={id}
      stacked={stacked}
      done={done}
      sortable={sortable}
      dragging={isDragging}
      className={className}
      style={style}
      {...attributes}
      onMouseDown={(event) => {
        if (!sortable || event.button !== 0) return
        event.stopPropagation()
        listeners?.onMouseDown?.(event)
      }}
      onKeyDown={(event) => {
        if (!sortable || event.target !== event.currentTarget) return
        // Capture only the drag-activation keys, and stop them from also
        // starting a drag on the surrounding tile. Everything else — Escape in
        // particular — must bubble to document-level listeners.
        if (event.key !== " " && event.key !== "Enter") return
        event.stopPropagation()
        listeners?.onKeyDown?.(event)
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      {children}
    </TodoTaskRow>
  )
}
