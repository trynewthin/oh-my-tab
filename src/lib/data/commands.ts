import { z } from "zod"
import type { WorkspaceSection } from "@/lib/data/keys"
import {
  gridSchema,
  homePatchSchema,
  patchHomeSettings,
  searchSchema,
  themeSchema,
  type Config,
  defaultConfig,
} from "@/lib/data/config"
import {
  validSharedGarden,
  type SharedGarden,
} from "@/lib/garden/shared-garden"
import { DataError } from "@/lib/data/errors"
import { validGridItem } from "@/lib/grid/validation"
import type { EcosystemItem } from "@/lib/grid/types"

export { writeRequestSchema } from "@/lib/data/idempotency"

export const workspaceCommandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("workspace.reset"),
    categories: z
      .array(z.enum(["preferences", "background", "bookmarks", "garden"]))
      .min(1),
  }),
  z.object({ type: z.literal("settings.patch"), patch: homePatchSchema }),
  themeSchema.extend({
    type: z.literal("theme.set"),
  }),
  z.object({ type: z.literal("search.configure"), search: searchSchema }),
  z.object({ type: z.literal("grid.replace"), grid: gridSchema }),
  z.object({
    type: z.literal("garden.configure"),
    garden: z.custom<SharedGarden>(validSharedGarden),
  }),
  z.object({
    type: z.literal("garden.update-widget"),
    garden: z.custom<SharedGarden>(validSharedGarden),
    widget: z.custom<EcosystemItem>(
      (value) => validGridItem(value) && value.kind === "ecosystem"
    ),
  }),
  z.object({ type: z.literal("onboarding.set-seen"), seen: z.boolean() }),
])

export type WorkspaceCommand = z.infer<typeof workspaceCommandSchema>

type ResetCategory = Extract<
  WorkspaceCommand,
  { type: "workspace.reset" }
>["categories"][number]

const sectionsByResetCategory = {
  preferences: ["home", "theme", "search"],
  background: ["home"],
  bookmarks: ["grid"],
  garden: ["garden"],
} satisfies Record<ResetCategory, WorkspaceSection[]>

export function resetSections(
  categories: readonly ResetCategory[]
): WorkspaceSection[] {
  return [
    ...new Set(
      categories.flatMap((category) => sectionsByResetCategory[category])
    ),
  ]
}

export const commandSections: Record<
  Exclude<WorkspaceCommand["type"], "workspace.reset">,
  WorkspaceSection[]
> = {
  "settings.patch": ["home"],
  "theme.set": ["theme"],
  "search.configure": ["search"],
  "grid.replace": ["grid"],
  "garden.configure": ["garden"],
  "onboarding.set-seen": ["onboarding"],
  "garden.update-widget": ["garden", "grid"],
}

// 持久化层根据命令元数据选择文档与资源，无需识别具体命令。
export function workspaceCommandMetadata(command: WorkspaceCommand): {
  sections: WorkspaceSection[]
  referencedAssetId?: string | null
  clearsBackgroundAsset?: boolean
} {
  if (command.type === "workspace.reset")
    return {
      sections: resetSections(command.categories),
      clearsBackgroundAsset: command.categories.includes("background"),
    }
  return {
    sections: commandSections[command.type],
    referencedAssetId:
      command.type === "settings.patch"
        ? command.patch.backgroundImage
        : undefined,
  }
}

// These commands contain business data only: no store methods, closures,
// persistence keys or transport-specific values cross the service boundary.
export function applyWorkspaceCommand(
  config: Config,
  command: WorkspaceCommand
): Config {
  switch (command.type) {
    case "workspace.reset": {
      const defaults = defaultConfig()
      let next = config
      if (command.categories.includes("preferences"))
        next = {
          ...next,
          home: {
            ...defaults.home,
            backgroundImage: config.home.backgroundImage,
            backgroundType: config.home.backgroundType,
          },
          theme: defaults.theme,
          search: defaults.search,
        }
      if (command.categories.includes("background"))
        next = {
          ...next,
          home: {
            ...next.home,
            backgroundImage: null,
            backgroundType: "solid",
          },
        }
      if (command.categories.includes("bookmarks"))
        next = {
          ...next,
          grid: {
            items: [],
            layouts: {},
            mockDataVersion: config.grid.mockDataVersion,
          },
        }
      if (command.categories.includes("garden"))
        next = { ...next, garden: defaults.garden }
      return next
    }
    case "settings.patch":
      return { ...config, home: patchHomeSettings(config.home, command.patch) }
    case "theme.set": {
      const { theme, uiRadius, uiBorder, uiShadow, settingsAppearance } =
        command
      return {
        ...config,
        theme: {
          ...config.theme,
          theme,
          ...(uiRadius === undefined ? {} : { uiRadius }),
          ...(uiBorder === undefined ? {} : { uiBorder }),
          ...(uiShadow === undefined ? {} : { uiShadow }),
          ...(settingsAppearance === undefined ? {} : { settingsAppearance }),
        },
      }
    }
    case "search.configure":
      return { ...config, search: command.search }
    case "grid.replace":
      return { ...config, grid: command.grid }
    case "garden.configure":
      return { ...config, garden: command.garden }
    case "garden.update-widget": {
      if (
        !config.grid.items.some(
          (item) => item.id === command.widget.id && item.kind === "ecosystem"
        )
      )
        throw new DataError("NOT_FOUND", { id: command.widget.id })
      return {
        ...config,
        garden: command.garden,
        grid: {
          ...config.grid,
          items: config.grid.items.map((item) =>
            item.id === command.widget.id ? command.widget : item
          ),
        },
      }
    }
    case "onboarding.set-seen":
      return { ...config, onboarding: { seen: command.seen } }
  }
}
