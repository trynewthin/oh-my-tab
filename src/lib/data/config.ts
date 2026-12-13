import { defaultCardFrame } from "@/lib/appearance/card-frame"
import { defaultIconProtection } from "@/lib/appearance/icon-protection"
import { normalizeItemTextures } from "@/lib/grid/item-texture"
import { z } from "zod"
import { CONFIG_VERSION } from "@/lib/data/version"
import {
  settingsAppearanceSchema,
  uiDepthOptions,
  uiRadiusOptions,
} from "@/lib/appearance/ui-appearance"
import { sanitizeFolderBorder } from "@/lib/appearance/folder-border"
import { defaultPopupAppearance } from "@/lib/appearance/popup-appearance"
import { GRID_COLUMNS, itemWidth } from "@/lib/grid/grid-layout"
import { validGridItem } from "@/lib/grid/validation"
import { type GridItem } from "@/lib/grid/types"
import {
  defaultHomeSettings,
  homeFieldShapes,
  normalizeHomeTabAppearance,
  sanitizeDotMatrixText,
  defaultFolderStyle,
  DEFAULT_TAB_EFFECT_COVERAGE,
  DEFAULT_TAB_TEXTURE,
  syncTabRadius,
} from "@/lib/home"
import { defaultSearchEngines, isSearchUrl } from "@/lib/search/search-engines"
import {
  validSharedGarden,
  type SharedGarden,
} from "@/lib/garden/shared-garden"
import { sanitizeSquareTabAppearance } from "@/lib/appearance/tab-appearance"

export const homeFields = z.object(homeFieldShapes)

export const homeSchema = homeFields
  .extend({
    folderStyle: homeFieldShapes.folderStyle.default(
      defaultFolderStyle.folderStyle
    ),
  })
  .refine((home) => home.narrowGridColumns <= home.wideGridColumns, {
    path: ["narrowGridColumns"],
  })
  .transform((home) => {
    const tabAppearance = normalizeHomeTabAppearance(
      home.tabAppearance,
      home.folderRadius
    )
    return {
      ...home,
      popupAppearance: home.popupAppearance ?? { ...defaultPopupAppearance },
      tabAppearance,
      cardFrame: home.cardFrame ?? { ...defaultCardFrame },
      folderFrame: home.folderFrame ?? {},
      tabSizeStyles: home.tabSizeStyles ?? {},
      iconProtection: home.iconProtection ?? defaultIconProtection,
      squareTabAppearance: syncTabRadius(
        sanitizeSquareTabAppearance(home.squareTabAppearance),
        tabAppearance.radius
      ),
      folderRadius: tabAppearance.radius,
      folderBorder: sanitizeFolderBorder(home.folderBorder),
      folderShadow: home.folderShadow ?? defaultFolderStyle.folderShadow,
      squareTabTexture: home.squareTabTexture ?? DEFAULT_TAB_TEXTURE,
      squareTabEffectCoverage:
        home.squareTabEffectCoverage ?? DEFAULT_TAB_EFFECT_COVERAGE,
      text: sanitizeDotMatrixText(home.text),
    }
  })

export const homePatchSchema = homeFields.partial().strict()

export function patchHomeSettings(
  home: z.output<typeof homeSchema>,
  patch: z.output<typeof homePatchSchema>
) {
  const next = { ...home, ...patch }
  // 旧版补丁可单独修改圆角，保留现有标签外观的其余字段。
  if (patch.folderRadius !== undefined && patch.tabAppearance === undefined)
    next.tabAppearance = { ...home.tabAppearance, radius: patch.folderRadius }
  return homeSchema.parse(next)
}

export const searchSchema = z
  .object({
    engines: z
      .array(
        z.object({
          id: z.string(),
          name: z.string(),
          url: z.string().refine(isSearchUrl),
          icon: z
            .string()
            .refine((icon) =>
              defaultSearchEngines.some((preset) => preset.icon === icon)
            )
            .optional(),
        })
      )
      .min(1),
    selectedId: z.string(),
    openInNewTab: z.boolean(),
  })
  .refine(
    (search) =>
      search.engines.some((engine) => engine.id === search.selectedId) &&
      new Set(search.engines.map((engine) => engine.id)).size ===
        search.engines.length
  )

export const gridSchema = z
  .object({
    items: z.array(
      z.preprocess(
        (item) => normalizeItemTextures(item),
        z.custom<GridItem>(validGridItem)
      )
    ),
    layouts: z.record(
      z.string(),
      z.record(
        z.string(),
        z.object({
          x: z.number().int(),
          y: z.number().int().min(0).max(500),
        })
      )
    ),
    mockDataVersion: z.number().int().nonnegative().default(0),
  })
  .superRefine((grid, ctx) => {
    if (!grid.items.every(validGridItem)) return
    const ids = grid.items.flatMap((item) =>
      item.kind === "folder"
        ? [item.id, ...item.tabs.map((tab) => tab.id)]
        : item.kind === "button-slot"
          ? [item.id, ...item.controls.map((control) => control.id)]
          : [item.id]
    )
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: "custom", message: "duplicateIds", path: ["items"] })
    for (const [columns, positions] of Object.entries(grid.layouts)) {
      if (
        !GRID_COLUMNS.some((value) => String(value) === columns) ||
        Object.entries(positions).some(([id, position]) => {
          const item = grid.items.find((entry) => entry.id === id)
          return (
            position.x < 0 ||
            position.x >
              Number(columns) - (item ? itemWidth(item, Number(columns)) : 4)
          )
        })
      )
        ctx.addIssue({
          code: "custom",
          message: "invalidGrid",
          path: ["layouts", columns],
        })
    }
  })

export const themeSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  uiRadius: z.enum(uiRadiusOptions).optional(),
  uiBorder: z.enum(uiDepthOptions).optional(),
  uiShadow: z.enum(uiDepthOptions).optional(),
  // 保留 v5 备份与同步快照中的旧版设置窗外观。
  settingsAppearance: settingsAppearanceSchema.optional(),
})

export const configSchema = z.object({
  version: z.literal(CONFIG_VERSION),
  onboarding: z.object({ seen: z.boolean() }),
  garden: z.custom<SharedGarden>(validSharedGarden),
  home: homeSchema,
  theme: themeSchema,
  search: searchSchema,
  grid: gridSchema,
})

export type Config = z.infer<typeof configSchema>

export function defaultGarden(now = Date.now()) {
  return {
    points: 6,
    pointsUpdatedAt: now,
    album: [] as import("@/lib/grid/types").GardenPlant[],
    initialized: true,
  }
}

export function defaultSearch(): Config["search"] {
  return {
    engines: defaultSearchEngines
      .filter((engine) => ["google", "bing", "bingcn"].includes(engine.id))
      .map((engine) => ({ ...engine })),
    selectedId: "google",
    openInNewTab: true,
  }
}

export function defaultConfig(now = Date.now()): Config {
  return {
    version: CONFIG_VERSION,
    onboarding: { seen: false },
    garden: defaultGarden(now),
    home: defaultHomeSettings(),
    theme: { theme: "light" },
    search: defaultSearch(),
    grid: { items: [], layouts: {}, mockDataVersion: 0 },
  }
}
