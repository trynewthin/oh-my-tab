import type { TileRendererProps } from "./shared/tile-renderer-props"
import DraggableFolderTab from "./drag/draggable-folder-tab"
import DraggableTodoTask from "./drag/draggable-todo-task"
import GridCollectionExpansion from "./drag/grid-collection-expansion"
import Todo from "./tiles/todo/todo"
import Calendar from "./tiles/calendar/calendar"
import Ecosystem from "./tiles/garden/ecosystem"
import DotCanvasTile from "./tiles/dot-matrix/dot-canvas-tile"
import TabBackground from "./shared/tab-background"
import TabUI from "./tiles/bookmark/tab-ui"
import TabSurface from "./shared/tab-surface"
import ComponentBackground from "./shared/component-background"
import FolderUI from "./tiles/folder/folder-ui"
import FolderBorder from "./tiles/folder/folder-border"
import FolderTabRow from "./tiles/folder/folder-tab-row"
import TemplateTile from "./shared/template-tile"
import SearchTile from "./tiles/search/search-tile"
import ActionButton from "./tiles/button-slot/action-button"
import ButtonSlot from "./tiles/button-slot/button-slot"
import UtilityWidgetTile from "./tiles/utility/utility-widget-tile"
import { isUtilityWidget } from "@/lib/widgets/types"
import { memo } from "react"

function assertNever(value: never): never {
  throw new Error(`Unhandled kind: ${String(value)}`)
}

export const TileRenderer = memo(function TileRenderer({
  item,
  onOpen,
  preview = false,
  effectScope,
  sample = false,
  compactTab = false,
  folderTabs,
  todoTasks,
  editing = false,
  onAddControl,
  onRemoveControl,
}: TileRendererProps) {
  if (isUtilityWidget(item))
    return (
      <UtilityWidgetTile
        item={item}
        onOpen={onOpen}
        preview={preview}
        sample={sample}
      />
    )

  switch (item.kind) {
    case "button-slot":
      return (
        <ButtonSlot
          item={item}
          preview={preview}
          editing={editing}
          onAddControl={onAddControl}
          onRemoveControl={onRemoveControl}
        />
      )
    case "button":
      return <ActionButton item={item} preview={preview} />
    case "search-minimal":
      return <SearchTile item={item} preview={preview} />
    case "todo":
      return (
        <Todo
          item={item}
          preview={preview}
          tasks={todoTasks}
          TaskRow={DraggableTodoTask}
          Expansion={GridCollectionExpansion}
        />
      )
    case "calendar":
      return <Calendar item={item} preview={preview} />
    case "ecosystem":
      return (
        <Ecosystem
          item={item}
          preview={preview}
          onEdit={onOpen}
          scope={effectScope}
        />
      )
    case "template":
      return <TemplateTile item={item} preview={preview} />
    case "dot-canvas":
      return <DotCanvasTile item={item} onOpen={onOpen} />
    case "tab":
      return compactTab ? (
        <FolderTabRow
          tab={item}
          color={item.color}
          folderId={item.id}
          index={0}
          animated={!!item.dynamicEffect}
          preview
        />
      ) : (
        <TabSurface size={item.size} showShadow>
          <TabBackground
            item={item}
            animated={!!item.dynamicEffect}
            entrance={!preview}
            scope={effectScope}
          />
          <TabUI item={item} preview={preview} />
        </TabSurface>
      )
    case "folder":
      return (
        <>
          <ComponentBackground
            applyFolderShadow
            scope={effectScope}
            appearanceId={item.id}
            color={item.color}
            animated={!preview && !!item.dynamicEffect}
          />
          <FolderUI
            item={item}
            onOpen={onOpen}
            DraggableTab={preview ? undefined : DraggableFolderTab}
            tabs={folderTabs}
          />
          <FolderBorder />
        </>
      )
  }
  return assertNever(item)
})
