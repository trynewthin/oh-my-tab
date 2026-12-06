import { DexieEntryRepository } from "@/lib/data/dexie-repository"
import {
  clearStorageData,
  initializeLegacyStorage,
  verifyLegacySource,
} from "@/lib/data/legacy-cutover"
import { createWriteCoordinator } from "@/lib/data/write-coordinator"
import { storageMessage } from "@/lib/storage-messages"
import {
  DATA_KEYS,
  REVISION_KEY,
  documentRevisions,
  revisionEntries,
} from "@/lib/data/keys"
import type { Entries, EntryMutation } from "@/lib/data/repository"
import { DataError } from "@/lib/data/errors"
import { assertWritable } from "@/lib/data/writable"

export { DATA_KEYS, DEVICE_KEYS } from "@/lib/data/keys"
export { chromeStorage } from "@/lib/data/legacy-storage"

export const repository = new DexieEntryRepository()
export const storageLabel = () => storageMessage("indexedDbLabel")
const listeners = new Set<(keys: string[]) => void>()
let unsubscribeRepository: (() => void) | undefined

export function subscribeStorage(listener: (keys: string[]) => void) {
  listeners.add(listener)
  unsubscribeRepository ??= repository.subscribe((keys) => {
    listeners.forEach((callback) => callback(keys))
  })
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      unsubscribeRepository?.()
      unsubscribeRepository = undefined
    }
  }
}

export const readEntries = (keys: readonly string[]) => repository.read(keys)
export const allEntries = () => repository.read()

const writes = createWriteCoordinator((error) =>
  error instanceof Error ? error : new Error(storageMessage("persistFailed"))
)
export const {
  drainWrites: flushStorage,
  registerStorageReset,
  registerWriteDrain,
  subscribeStorageErrors,
} = writes

export function reportWriteFailure(error: unknown, keys: string[]) {
  if (writes.emitStorageError(error))
    listeners.forEach((listener) => listener(keys))
}

function enqueue<T>(keys: string[], operation: () => Promise<T>): Promise<T> {
  return writes.enqueueWrite(
    async () => {
      await verifyLegacySource(repository)
      return operation()
    },
    (error) => reportWriteFailure(error, keys)
  )
}

export function writeEntries(
  values: Entries,
  notify = true,
  expected?: Entries
): Promise<void> {
  const keys = Object.keys(values)
  return enqueue(keys, () =>
    repository.mutate(
      (current) => {
        assertWritable(current, keys)
        if (
          expected &&
          Object.keys(expected).some((key) => current[key] !== expected[key])
        )
          throw new DataError(
            "CONFLICT",
            undefined,
            storageMessage("staleWrite")
          )
        const updates = keys.some((key) =>
          (DATA_KEYS as readonly string[]).includes(key)
        )
          ? {
              ...values,
              ...revisionEntries(documentRevisions(values)),
              [REVISION_KEY]: crypto.randomUUID(),
            }
          : values
        return { updates, notify, result: undefined }
      },
      [
        ...new Set([
          ...keys,
          ...Object.keys(expected ?? {}),
          REVISION_KEY,
          "omt.migrations",
        ]),
      ]
    )
  )
}

export async function storageRevision() {
  await flushStorage()
  return (await readEntries([REVISION_KEY]))[REVISION_KEY] as string | undefined
}

export const initializeStorage = () => initializeLegacyStorage(repository)

export async function replaceData(
  values: Entries,
  revision: string | undefined
) {
  await flushStorage()
  await writeEntries(values, true, { [REVISION_KEY]: revision })
}

export async function mutateEntries<T>(
  operation: (entries: Entries) => EntryMutation<T>,
  keys?: readonly string[]
): Promise<T> {
  await writes.drainQueuedWrites()
  return enqueue(keys ? [...keys] : [], () =>
    repository.mutate(operation, keys)
  )
}

export async function editStoredEntries(
  plan: (entries: Entries) => { updates: Entries; remove: string[] }
) {
  await flushStorage()
  await mutateEntries((entries) => {
    const { updates, remove } = plan(entries)
    assertWritable(entries, [...Object.keys(updates), ...remove])
    if (!Object.keys(updates).length && !remove.length)
      return { updates, remove, result: undefined }
    return {
      updates: {
        ...updates,
        ...revisionEntries(
          documentRevisions(
            Object.fromEntries([
              ...Object.entries(updates),
              ...remove.map((key) => [key, null]),
            ])
          )
        ),
        ...([...Object.keys(updates), ...remove].some((key) =>
          (DATA_KEYS as readonly string[]).includes(key)
        )
          ? { [REVISION_KEY]: crypto.randomUUID() }
          : {}),
      },
      remove,
      result: undefined,
    }
  })
}

export async function clearEntries() {
  await flushStorage()
  await clearStorageData(repository, writes.notifyStorageReset)
}
