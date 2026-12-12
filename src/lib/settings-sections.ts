import type { TabSize } from "@/lib/grid/types"

type SettingsNavEntry<Id extends string = string> = {
  id: Id
  labelKey: string
  icon: string
  requires?: "toolbarPopup"
  children?: never
  tabSize?: TabSize
  submenu?: readonly SettingsNavEntry<Id>[]
}

type SettingsNavGroup<Id extends string = string> = {
  id: string
  labelKey: string
  children: readonly SettingsNavEntry<Id>[]
  icon?: never
  requires?: never
}

const navigation = [
  {
    id: "general",
    labelKey: "settings.nav.general",
    children: [
      {
        id: "general-basic",
        labelKey: "settings.nav.generalBasic",
        icon: "gear",
      },
      {
        id: "search-engines",
        labelKey: "settings.nav.search",
        icon: "magnifying-glass",
      },
      {
        id: "general-apps",
        labelKey: "settings.nav.apps",
        icon: "squares-four",
      },
    ],
  },
  {
    id: "personalization",
    labelKey: "settings.nav.personalization",
    children: [
      {
        id: "personalization-appearance",
        labelKey: "settings.nav.personalizationGlobalStyles",
        icon: "palette",
      },
      {
        id: "home-top",
        labelKey: "settings.nav.home",
        icon: "house",
      },
      {
        id: "popup-appearance",
        labelKey: "settings.nav.popupAppearance",
        icon: "app-window",
        requires: "toolbarPopup",
      },
      {
        id: "personalization-tabs",
        labelKey: "settings.nav.personalizationTabs",
        icon: "cards",
        submenu: [
          {
            id: "personalization-tabs",
            labelKey: "settings.tabs.common",
            icon: "squares-four",
          },
          ...(
            [
              "square-small",
              "square-medium",
              "small",
              "medium",
              "square-large",
            ] as const
          ).map((tabSize) => ({
            id: `personalization-tabs-${tabSize}` as const,
            labelKey: "settings.tabs.sizeLabel",
            icon: "cards",
            tabSize,
          })),
          {
            id: "personalization-folders",
            labelKey: "settings.nav.personalizationFolders",
            icon: "folder-simple",
          },
        ],
      },
      {
        id: "personalization-material",
        labelKey: "settings.nav.personalizationMaterial",
        icon: "stack",
      },
    ],
  },
  {
    id: "about",
    labelKey: "settings.nav.about",
    icon: "info",
  },
] as const satisfies readonly (SettingsNavEntry | SettingsNavGroup)[]

type Leaf<T> = T extends { children: readonly (infer Entry)[] }
  ? Leaf<Entry>
  : T extends { submenu: readonly (infer Entry)[] }
    ? Entry
    : T

export type SettingsSection = Leaf<(typeof navigation)[number]>["id"]
export type SettingsNavRoute = SettingsNavEntry<SettingsSection>
export type SettingsNavNode =
  SettingsNavRoute | SettingsNavGroup<SettingsSection>

export const settingsNav: readonly SettingsNavNode[] = navigation
export const defaultSettingsSection = "search-engines" satisfies SettingsSection

export const settingsSections = settingsNav.flatMap((node) =>
  node.children
    ? node.children.flatMap(
        (child) => child.submenu?.map((route) => route.id) ?? [child.id]
      )
    : [node.id]
)

export function isSettingsSection(value: string): value is SettingsSection {
  return settingsSections.some((id) => id === value)
}
