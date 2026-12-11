import { CONFIG_VERSION } from "@/lib/data/version"

export const MIN_SUPPORTED_CONFIG_VERSION = 1

export type ConfigMigrationStep = {
  readonly from: number
  readonly to: number
  readonly description: string
  migrate(doc: Record<string, unknown>): Record<string, unknown>
}

export class ConfigMigrationError extends Error {
  readonly code: "INVALID_CONFIG" | "UNSUPPORTED_VERSION"
  readonly reason: "invalid-grid" | undefined

  constructor(
    code: ConfigMigrationError["code"],
    options?: { reason?: ConfigMigrationError["reason"]; message?: string }
  ) {
    super(options?.message ?? code)
    this.name = "ConfigMigrationError"
    this.code = code
    this.reason = options?.reason
  }
}

// 每个支持的来源版本都必须有唯一的下一步。
export function validateMigrationSteps(
  steps: readonly ConfigMigrationStep[],
  targetVersion: number
): void {
  let version = MIN_SUPPORTED_CONFIG_VERSION
  for (const step of steps) {
    if (step.from !== version || step.to !== version + 1)
      throw new Error(
        `Invalid config migration step: ${step.from} -> ${step.to}`
      )
    version = step.to
  }
  if (version !== targetVersion)
    throw new Error(
      `Missing config migration chain to version ${targetVersion}`
    )
}

export function runConfigMigrations(
  raw: unknown,
  {
    targetVersion = CONFIG_VERSION,
    steps,
  }: { targetVersion?: number; steps: readonly ConfigMigrationStep[] }
): Record<string, unknown> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    throw new ConfigMigrationError("INVALID_CONFIG")
  const source = raw as Record<string, unknown>
  const { version } = source
  if (
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < MIN_SUPPORTED_CONFIG_VERSION
  )
    throw new ConfigMigrationError("INVALID_CONFIG")
  if (version > targetVersion)
    throw new ConfigMigrationError("UNSUPPORTED_VERSION")

  let doc = { ...source }
  if (version === targetVersion) return doc
  validateMigrationSteps(steps, targetVersion)
  // 版本归流水线管理，转换函数只负责文档内容。
  for (const step of steps)
    if (step.from >= version) doc = { ...step.migrate(doc), version: step.to }
  return doc
}
