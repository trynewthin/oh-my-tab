import { createJSONStorage, type StateStorage } from "zustand/middleware"
import { STORAGE_VERSION } from "@/lib/data/version"
import { sanitizeState } from "@/lib/data/sanitize"
import { encodeEnvelope, inspectEnvelope } from "@/lib/data/envelope"
import { readEntries, writeEntries } from "./storage-engine"

const loaded = new Map<string, unknown>()
// Records that failed even the tolerant read stay untouched until the store
// writes; the first write then archives the original under a rescue key so
// neither the old data nor the new edits are lost.
const protectedKeys = new Set<string>()
const RESCUE_PREFIX = "rescue:"

export type ReadIssue = {
  key: string
  reason: "unreadable" | "partial"
  message?: string
}
const readIssues: ReadIssue[] = []
export function recordReadIssue(issue: ReadIssue) {
  readIssues.push(issue)
}
// Drains issues accumulated during hydration; hydrate.ts folds them into
// the migration report so degraded reads stay visible to the user.
export function drainReadIssues(): ReadIssue[] {
  const issues = readIssues.splice(0)
  return issues
}

export function readStoredValue(name: string, value: unknown): string | null {
  const envelope = inspectEnvelope(value, STORAGE_VERSION, { strict: false })
  if (
    envelope.status !== "missing" &&
    (envelope.status !== "ok" || envelope.version !== STORAGE_VERSION)
  ) {
    const result = sanitizeState(
      name,
      envelope.status === "ok" ? envelope.state : undefined
    )
    loaded.set(name, value)
    if (!result.ok) {
      recordReadIssue({
        key: name,
        reason: "unreadable",
        message:
          result.error instanceof Error ? result.error.message : undefined,
      })
      protectedKeys.add(name)
      return null
    }
    recordReadIssue({ key: name, reason: "partial" })
    return encodeEnvelope(result.state)
  }
  protectedKeys.delete(name)
  loaded.set(name, value)
  return typeof value === "string" ? value : null
}

const adapter: StateStorage = {
  async getItem(name) {
    return readStoredValue(name, (await readEntries([name]))[name])
  },
  setItem(name, value) {
    const before = loaded.get(name)
    if (before === value) return
    loaded.set(name, value)
    const values: Record<string, unknown> = { [name]: value }
    if (protectedKeys.delete(name)) values[`${RESCUE_PREFIX}${name}`] = before
    void writeEntries(values, true, { [name]: before }).catch(() => {})
  },
  removeItem(name) {
    const values: Record<string, unknown> = { [name]: null }
    if (protectedKeys.delete(name))
      values[`${RESCUE_PREFIX}${name}`] = loaded.get(name)
    loaded.set(name, null)
    void writeEntries(values).catch(() => {})
  },
}
export function storageOptions<T = unknown>() {
  return {
    storage: createJSONStorage<T>(() => adapter),
    skipHydration: true,
    version: STORAGE_VERSION,
  }
}

export function resetStorageAdapter() {
  loaded.clear()
  protectedKeys.clear()
  readIssues.length = 0
}
