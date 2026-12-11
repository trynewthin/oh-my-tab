import { notConnectedError, syncError } from "./errors"
import type { SyncContext, SyncSession } from "./types"

export async function readSession<S extends SyncSession>({
  store,
  expectedRaw,
}: SyncContext<S>) {
  const current = await store.read()
  if (expectedRaw !== undefined && current?.raw !== expectedRaw)
    throw syncError("connectionChanged")
  if (!current) throw notConnectedError()
  return current
}
