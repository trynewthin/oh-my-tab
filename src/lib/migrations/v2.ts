import { legacyCardFrame } from "@/lib/appearance/card-frame"
import { i18n } from "@/i18n"
import { CONFIG_VERSION } from "@/lib/data/version"
import {
  ConfigMigrationError,
  runConfigMigrations,
} from "@/lib/migrations/pipeline"
import {
  createConfigMigrationSteps,
  migrateGardenState,
  migrateGridState,
  record,
} from "@/lib/migrations/steps/v1-to-v5"

export {
  migrateHomeState as migrateHome,
  record,
} from "@/lib/migrations/steps/v1-to-v5"

export function localizeMigrationError(error: ConfigMigrationError) {
  const message = i18n.t(
    error.reason === "invalid-grid"
      ? "grid.error.corruptGrid"
      : "settings.errors.invalidContentOrSettings"
  )
  return new ConfigMigrationError(error.code, { reason: error.reason, message })
}

export function migrateGrid(value: unknown) {
  try {
    return migrateGridState(value)
  } catch (error) {
    throw error instanceof ConfigMigrationError
      ? localizeMigrationError(error)
      : error
  }
}

// 兼容旧调用方原地更新网格的约定。
export function migrateGardenData(
  grid: Record<string, unknown>,
  value: unknown,
  now: number
) {
  try {
    const next = migrateGardenState(grid, value, now)
    Object.assign(grid, next.grid)
    return next.garden
  } catch (error) {
    throw error instanceof ConfigMigrationError
      ? localizeMigrationError(error)
      : error
  }
}

export function migrateConfig(value: unknown, now = Date.now()): unknown {
  try {
    const config = runConfigMigrations(value, {
      steps: createConfigMigrationSteps(now),
    })
    const home = record(config.home)
    if (config.home === home && home.cardFrame === undefined) {
      config.home = {
        ...home,
        cardFrame: legacyCardFrame(record(config.theme)),
      }
    }
    // 保留旧入口在读当前版本时返回独立副本的约定。
    return record(value).version === CONFIG_VERSION
      ? structuredClone(config)
      : config
  } catch (error) {
    throw error instanceof ConfigMigrationError
      ? localizeMigrationError(error)
      : error
  }
}
