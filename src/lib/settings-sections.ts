import type { TabSize } from "@/lib/grid/types"
import type { TunableMaterialStyle } from "@/lib/material/registry"

type SettingsNavEntry<Id extends string = string> = {
  id: Id
  labelKey: string
  icon: string
  requires?: "toolbarPopup"
  children?: never
  tabSize?: TabSize
  materialStyle?: TunableMaterialStyle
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
        submenu: [
          {
            id: "personalization-material",
            labelKey: "settings.effects.burning",
            icon: "stack",
            materialStyle: "burning",
          },
          {
            id: "personalization-material-burning-v2",
            labelKey: "settings.effects.burningV2",
            icon: "stack",
            materialStyle: "burning-v2",
          },
          {
            id: "personalization-material-topo-contour",
            labelKey: "settings.effects.topoContour",
            icon: "stack",
            materialStyle: "topo-contour",
          },
          {
            id: "personalization-material-sun-caustics",
            labelKey: "settings.effects.sunCaustics",
            icon: "stack",
            materialStyle: "sun-caustics",
          },
          {
            id: "personalization-material-liquid-glass",
            labelKey: "settings.effects.liquidGlass",
            icon: "stack",
            materialStyle: "liquid-glass",
          },
          {
            id: "personalization-material-fair-isle",
            labelKey: "settings.effects.fairIsle",
            icon: "stack",
            materialStyle: "fair-isle",
          },
        ],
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
