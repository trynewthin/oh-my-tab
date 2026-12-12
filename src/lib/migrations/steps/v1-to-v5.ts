import { normalizeItemTextures } from "@/lib/grid/item-texture"
import {
  DEFAULT_GRID_SCALE,
  DEFAULT_NARROW_GRID_COLUMNS,
  DEFAULT_WIDE_GRID_COLUMNS,
} from "@/lib/grid/grid-layout"
import {
  DEFAULT_TAB_EFFECT_COVERAGE,
  DEFAULT_FOLDER_RADIUS,
  defaultFolderStyle,
  defaultQuickBar,
  defaultTraditionalTopSpacing,
} from "@/lib/home"
import { defaultSearchShortcuts } from "@/lib/search/search-shortcuts"
import { normalizeMaterialStyle } from "@/lib/material/registry"
import { sanitizeTabAppearance } from "@/lib/appearance/tab-appearance"
import { DEFAULT_FOLDER_BORDER } from "@/lib/appearance/folder-border"
import { MOCK_DATA_VERSION } from "@/lib/grid/mock-version"
import { validGridItem } from "@/lib/grid/validation"
import { migrateDotCanvas } from "@/lib/migrations/dot-canvas"
import { migrateGarden } from "@/lib/migrations/garden"
import { dropRemovedGridItems } from "@/lib/migrations/removed-items"
import {
  ConfigMigrationError,
  type ConfigMigrationStep,
} from "@/lib/migrations/pipeline"

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

// 补齐旧主页字段，保留已保存的显式设置。
export function migrateHomeState(value: unknown) {
  const home = { ...record(value) }
  const legacyStyle = normalizeMaterialStyle(home.effectStyle)
  home.tabTexture = normalizeMaterialStyle(
    home.tabTexture ??
      (legacyStyle === "none" || legacyStyle === "topo-contour"
        ? legacyStyle
        : "burning")
  )
  if (home.squareTabTexture !== undefined)
    home.squareTabTexture = normalizeMaterialStyle(home.squareTabTexture)
  home.backgroundType ??= "solid"
  if (home.backgroundType === "explore") home.backgroundType = "solid"
  home.layoutMode ??= "traditional"
  home.quickBar ??= defaultQuickBar()
  home.gridScale ??= DEFAULT_GRID_SCALE
  home.wideGridColumns ??= DEFAULT_WIDE_GRID_COLUMNS
  home.narrowGridColumns ??= Math.min(
    DEFAULT_NARROW_GRID_COLUMNS,
    Number(home.wideGridColumns)
  )
  home.backgroundImage ??= null
  home.backgroundPalette ??= "gray"
  home.searchBoxStyle ??= "full"
  home.searchShortcuts ??= defaultSearchShortcuts()
  home.traditionalTopSpacing ??= defaultTraditionalTopSpacing
  home.folderStyle ??= defaultFolderStyle.folderStyle
  home.folderRadius ??= DEFAULT_FOLDER_RADIUS
  home.folderBorder ??= { ...DEFAULT_FOLDER_BORDER }
  home.tabEffectCoverage ??= DEFAULT_TAB_EFFECT_COVERAGE
  home.tabAppearance = sanitizeTabAppearance(home.tabAppearance)
  home.newTabsDynamicEffect ??= false
  home.burningAmplitude ??= 1
  home.transitionsEnabled ??= home.burningEntrance === true
  delete home.effectStyle
  delete home.burningEntrance
  delete home.gridMode
  return home
}
function migratePlant(value: unknown) {
  const plant = { ...record(value) }
  if (plant.name === "未命名植物") delete plant.name
  if (typeof plant.plantedAt === "number" && typeof plant.slot === "number")
    plant.seed ??= (Math.floor(plant.plantedAt) + plant.slot * 997) >>> 0
  if (plant.appearance === undefined) {
    if (plant.appearanceVersion !== undefined && plant.appearanceVersion !== 2)
      throw new ConfigMigrationError("INVALID_CONFIG", {
        reason: "invalid-grid",
      })
    plant.appearance = plant.appearanceVersion === 2 ? "varied" : "classic"
  }
  delete plant.appearanceVersion
  return plant
}
export function migrateGridState(value: unknown) {
  const grid = structuredClone(record(value))
  if (!Array.isArray(grid.items)) return grid
  const retained = dropRemovedGridItems(grid.items)
  const ids = new Set(retained.items.map((value) => record(value).id))
  grid.items = retained.items.flatMap((value) => {
    const item = record(value)
    if (item.kind === "countdown") {
      if (item.size === "large") item.size = "small"
      if (item.size === "medium") item.size = "wide"
    }
    if (
      item.kind === "countdown" &&
      item.event === undefined &&
      Array.isArray(item.events)
    ) {
      const events = item.events
      delete item.events
      if (events.length === 0) return [{ ...item, event: null }]
      // 每个事件生成一张卡片，首张保留原 ID 和布局位置。
      return events.map((event, index) => {
        let id = item.id
        if (index > 0) {
          const base = `${item.id}:countdown:${index}`
          id = base
          let suffix = 1
          while (ids.has(id)) id = `${base}:${suffix++}`
          ids.add(id)
        }
        const { title, date } = record(event)
        return { ...item, id, event: { title, date } }
      })
    }
    if (item.kind === "ecosystem" && Array.isArray(item.plants)) {
      item.plants = item.plants.map(migratePlant)
      if (Array.isArray(item.album)) item.album = item.album.map(migratePlant)
    }
    if (item.kind === "dot-canvas") migrateDotCanvas(item)
    if (item.kind === "pomodoro") {
      item.breakMinutes ??= 0
      item.loop ??= false
      item.phase ??= "focus"
    }
    return [normalizeItemTextures(item)]
  })
  for (const positions of Object.values(record(grid.layouts)))
    for (const id of retained.removedIds) delete record(positions)[id]
  return grid
}
export function migrateGardenState(
  grid: Record<string, unknown>,
  value: unknown,
  now: number
) {
  const items = Array.isArray(grid.items) ? grid.items : []
  if (!items.every(validGridItem))
    throw new ConfigMigrationError("INVALID_CONFIG", { reason: "invalid-grid" })
  const garden =
    value && record(value).initialized !== false
      ? { ...record(value) }
      : { ...migrateGarden(items, now) }
  if (Array.isArray(garden.album)) garden.album = garden.album.map(migratePlant)
  // 先归并旧花盆中的数据，再移除已经转入共享花园的字段。
  const nextItems = items.map((item) => {
    if (item.kind !== "ecosystem") return item
    const { album, points, pointsUpdatedAt, lastCheckIn, ...pot } = item
    void album
    void points
    void pointsUpdatedAt
    void lastCheckIn
    return pot
  })
  return {
    garden,
    grid: Array.isArray(grid.items) ? { ...grid, items: nextItems } : grid,
  }
}

export function migrateSearchEnginesState(value: unknown) {
  const search = record(value)
  return { ...search, openInNewTab: search.openInNewTab ?? true }
}

function migrateLegacyConfig(source: Record<string, unknown>, now: number) {
  const config = structuredClone(source)
  const { grid, garden } = migrateGardenState(
    migrateGridState(config.grid),
    config.garden,
    now
  )
  return {
    ...config,
    home: migrateHomeState(config.home),
    search: migrateSearchEnginesState(config.search),
    grid: { ...grid, mockDataVersion: MOCK_DATA_VERSION },
    garden,
    onboarding: config.onboarding ?? { seen: true },
  }
}

export function createConfigMigrationSteps(
  now: number
): readonly ConfigMigrationStep[] {
  // v1 到 v4 共用同一次历史转换。中间步骤只推进版本，避免重加默认值或拆分组件。
  return [
    { from: 1, to: 2, description: "接受 v1 配置", migrate: (doc) => doc },
    { from: 2, to: 3, description: "接受 v2 配置", migrate: (doc) => doc },
    { from: 3, to: 4, description: "接受 v3 配置", migrate: (doc) => doc },
    {
      from: 4,
      to: 5,
      description: "统一旧版主页、网格、搜索引擎和共享花园",
      migrate: (doc) => migrateLegacyConfig(doc, now),
    },
  ]
}
