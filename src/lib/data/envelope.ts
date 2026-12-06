import { STORAGE_VERSION } from "@/lib/data-version"

export type StoredEnvelope<T> = {
  state: T
  version: number
  minReadVersion?: number
}

export type EnvelopeInspection =
  | { status: "missing" }
  | ({ status: "ok" } & StoredEnvelope<unknown>)
  | ({ status: "unsupported-version" } & Omit<StoredEnvelope<unknown>, "state">)
  | { status: "invalid" }

export function encodeEnvelope<T>(state: T, version = STORAGE_VERSION): string {
  return JSON.stringify({ state, version } satisfies StoredEnvelope<T>)
}

function parseEnvelope(raw: unknown): Record<string, unknown> | undefined {
  if (typeof raw !== "string") return undefined
  try {
    const envelope: unknown = JSON.parse(raw)
    if (envelope && typeof envelope === "object" && !Array.isArray(envelope))
      return envelope as Record<string, unknown>
  } catch {
    // 调用方决定如何报告或保留原始内容。
  }
}

function isVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
}

// 宽松读可尝试较新的状态，但始终遵守最低读取版本。兼容旧存储的调用方可将无版本条目视为 v0。
export function inspectEnvelope(
  raw: unknown,
  maxVersion = STORAGE_VERSION,
  { strict = true, legacyUnversioned = false } = {}
): EnvelopeInspection {
  if (raw == null) return { status: "missing" }
  const envelope = parseEnvelope(raw)
  if (!envelope) return { status: "invalid" }
  const { state, minReadVersion } = envelope
  const version = legacyUnversioned ? (envelope.version ?? 0) : envelope.version
  if (
    !isVersion(version) ||
    (minReadVersion !== undefined && !isVersion(minReadVersion))
  )
    return { status: "invalid" }

  const versions =
    minReadVersion === undefined ? { version } : { version, minReadVersion }
  if (
    (strict && version > maxVersion) ||
    (minReadVersion !== undefined && minReadVersion > maxVersion)
  )
    return { status: "unsupported-version", ...versions }
  return { status: "ok", state, ...versions }
}

// 写入保护沿用保守判定，即使版本字段不完整也保留声明较新版本的条目。
export function hasFutureEnvelopeVersion(raw: unknown): boolean {
  const envelope = parseEnvelope(raw)
  return [envelope?.version, envelope?.minReadVersion].some(
    (version) => typeof version === "number" && version > STORAGE_VERSION
  )
}
