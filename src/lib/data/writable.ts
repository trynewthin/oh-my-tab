import { hasFutureEnvelopeVersion } from "@/lib/data/envelope"
import { DataError } from "@/lib/data/errors"
import { PERSIST_KEYS } from "@/lib/data/keys"
import type { Entries } from "@/lib/data/repository"

export function assertWritable(
  entries: Entries,
  keys: readonly string[] = PERSIST_KEYS
) {
  for (const key of keys) {
    if (!(PERSIST_KEYS as readonly string[]).includes(key)) continue
    if (hasFutureEnvelopeVersion(entries[key]))
      throw new DataError("UNSUPPORTED_VERSION", { key })
  }
}
