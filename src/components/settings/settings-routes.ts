import {
  AppWindow,
  Cards,
  FolderSimple,
  Gear,
  House,
  Info,
  MagnifyingGlass,
  Palette,
  SquaresFour,
  Stack,
} from "@phosphor-icons/react"
import { appEnvironment } from "@/lib/app-environment"
import {
  defaultSettingsSection,
  settingsNav,
  type SettingsNavNode,
  type SettingsNavRoute,
  type SettingsSection,
} from "@/lib/settings-sections"

export function availableSettingsNav(): SettingsNavNode[] {
  const hasToolbarPopup = appEnvironment.hasToolbarPopup
  const available = (route: SettingsNavRoute) =>
    route.requires !== "toolbarPopup" || hasToolbarPopup
  return settingsNav.flatMap((node): SettingsNavNode[] => {
    if (!node.children) return available(node) ? [node] : []
    const children = node.children.filter(available)
    return children.length ? [{ ...node, children }] : []
  })
}

export function resolveSettingsSection(
  section: SettingsSection,
  navigation: SettingsNavNode[]
): SettingsSection {
  return collectSettingsRoutes(navigation).some(
    ({ route }) => route.id === section
  )
    ? section
    : defaultSettingsSection
}

export const settingsIcons = {
  "app-window": AppWindow,
  cards: Cards,
  "folder-simple": FolderSimple,
  gear: Gear,
  house: House,
  info: Info,
  "magnifying-glass": MagnifyingGlass,
  palette: Palette,
  "squares-four": SquaresFour,
  stack: Stack,
} as const

export type SettingsIconName = keyof typeof settingsIcons

export function settingsIcon(name?: string) {
  if (!name || !(name in settingsIcons)) return
  return settingsIcons[name as SettingsIconName]
}

export function collectSettingsRoutes(
  nodes: readonly SettingsNavNode[] = settingsNav
) {
  return nodes.flatMap<{ route: SettingsNavRoute; parent?: SettingsNavNode }>(
    (node) =>
      node.children
        ? node.children.flatMap((child) =>
            (child.submenu ?? [child]).map((route) => ({ route, parent: node }))
          )
        : [{ route: node }]
  )
}

export function findSettingsRoute(section: string) {
  return collectSettingsRoutes().find(({ route }) => route.id === section)
}

export function settingsRouteSurface(section: string) {
  return findSettingsRoute(section)?.parent?.id
}
