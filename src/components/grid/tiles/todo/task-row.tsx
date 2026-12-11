import type { ComponentPropsWithRef, CSSProperties, ReactNode } from "react"

export type TodoTaskRowProps = {
  id: string
  todoId: string
  surface: "preview" | "dialog"
  sortable: boolean
  stacked: boolean
  className: string
  style?: CSSProperties
  done: boolean
  children: ReactNode
}

export default function TodoTaskRow({
  id,
  stacked,
  sortable,
  dragging,
  className,
  done,
  ...props
}: Omit<TodoTaskRowProps, "todoId" | "surface"> &
  ComponentPropsWithRef<"div"> & { dragging: boolean }) {
  return (
    <div
      data-stack-row={stacked ? "" : undefined}
      data-tab-id={id}
      data-todo-done={done}
      className={`rounded-(--ui-radius-tile) ${className} ${sortable ? "cursor-grab" : ""} ${dragging ? "invisible" : ""}`}
      {...props}
    />
  )
}
