import type { HomeMaterial } from "@/lib/material/registry"
import {
  getComponentDefinition,
  isComponentSize,
  type GridItemSize,
} from "@/lib/grid/registry"
import type { UtilityWidgetItem } from "@/lib/widgets/types"
import type {
  FolderItem,
  GridItem,
  ButtonItem,
  TabEntry,
  TabItem,
  TemplateItem,
} from "@/lib/grid/types"

export type ConfigurableItem = Exclude<
  GridItem,
  | { kind: "dot-canvas" | "ecosystem" }
  | { kind: "search-minimal" }
  | UtilityWidgetItem
  | { kind: "button-slot" }
>

function assertNever(value: never): never {
  throw new Error(`Unhandled kind: ${String(value)}`)
}

export function configureComponent({
  existing,
  id,
  kind,
  name,
  size,
  color,
  texture = existing && "texture" in existing ? existing.texture : undefined,
  url,
  icon,
  action,
}: {
  existing?: ConfigurableItem
  id: string
  kind: ConfigurableItem["kind"]
  name: string
  size: GridItemSize
  color: string
  texture?: HomeMaterial
  url?: string
  icon?: string
  action?: ButtonItem["action"]
}): ConfigurableItem {
  if (!isComponentSize(kind, size))
    throw new Error(`Unsupported ${kind} size: ${size}`)
  if (kind === "tab") {
    if (!url) throw new Error("A tab URL is required")
    return {
      id,
      kind,
      name,
      url,
      color,
      texture,
      size: size as TabItem["size"],
      ...(icon === undefined ? {} : { icon }),
      dynamicEffect: existing?.kind === "tab" ? existing.dynamicEffect : false,
    }
  }
  if (kind === "folder")
    return {
      id,
      kind,
      name,
      color,
      texture,
      size: size as FolderItem["size"],
      tabs: existing?.kind === "folder" ? existing.tabs : [],
      dynamicEffect:
        existing?.kind === "folder" ? existing.dynamicEffect : false,
    }
  if (kind === "calendar")
    return {
      id,
      kind,
      name,
      color,
      size: size as Extract<GridItem, { kind: "calendar" }>["size"],
      dynamicEffect: existing?.dynamicEffect ?? false,
    }
  if (kind === "template")
    return {
      id,
      kind,
      name,
      color,
      size: size as TemplateItem["size"],
      dynamicEffect:
        existing?.kind === "template" ? existing.dynamicEffect : false,
    }
  if (kind === "todo")
    return {
      id,
      kind,
      name,
      color,
      texture,
      size: size as Extract<GridItem, { kind: "todo" }>["size"],
      tasks: existing?.kind === "todo" ? existing.tasks : [],
      dynamicEffect: existing?.dynamicEffect ?? false,
    }
  if (kind === "button")
    return {
      id,
      kind,
      name,
      color,
      size: "small",
      action:
        action ??
        (existing?.kind === "button" ? existing.action : "toggle-theme"),
      dynamicEffect: false,
    }
  assertNever(kind)
}

export function createTabItem({
  name,
  url,
  color,
  texture,
  dynamicEffect,
}: {
  name: string
  url: string
  color?: string
  texture?: HomeMaterial
  dynamicEffect?: boolean
}): TabItem {
  const definition = getComponentDefinition("tab")
  return {
    id: crypto.randomUUID(),
    kind: "tab",
    name,
    url,
    size: "small",
    color: color ?? definition.defaultColor,
    ...(texture === undefined ? {} : { texture }),
    ...(dynamicEffect === undefined ? {} : { dynamicEffect }),
  }
}

export function createFolderItem({
  name,
  tabs = [],
  color,
  texture,
  dynamicEffect = false,
}: {
  name: string
  tabs?: TabEntry[]
  color?: string
  texture?: HomeMaterial
  dynamicEffect?: boolean
}): FolderItem {
  const definition = getComponentDefinition("folder")
  return {
    id: crypto.randomUUID(),
    kind: "folder",
    name,
    tabs,
    size: "large",
    color: color ?? definition.defaultColor,
    ...(texture === undefined ? {} : { texture }),
    dynamicEffect,
  }
}

export const bookmarkItemFactory = {
  createTab: createTabItem,
  createFolder: createFolderItem,
}
