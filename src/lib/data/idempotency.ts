import { z } from "zod"
import { canonicalJson, sha256Hex } from "@/lib/data/codec"
import type { Config } from "@/lib/data/config"
import { DataError } from "@/lib/data/errors"
import {
  REVISION_KEY,
  documentRevisions,
  revisionEntries,
  type WorkspaceSection,
} from "@/lib/data/keys"
import type { Entries, EntryRepository } from "@/lib/data/repository"

// 回执与文档写入同一事务，重试先比对回执，再检查当前版本。
const REQUEST_LIFETIME = 24 * 60 * 60 * 1000
const RECEIPT_CLEANUP_INTERVAL = 60 * 60 * 1000
const MAX_CLOCK_SKEW = 5 * 60 * 1000

type WriteRequest = {
  requestId: string
  issuedAt: number
  expectedRevision: string | undefined
}

export const writeRequestSchema = z.object({
  requestId: z.string().min(1).max(128),
  issuedAt: z.number().int().nonnegative(),
  expectedRevision: z.string().optional(),
})

export type CommitReceipt = {
  requestId: string
  revision: string
  documentRevisions: Partial<Record<WorkspaceSection, string>>
}

export function assertRequest(input: unknown) {
  const parsed = writeRequestSchema.safeParse(input)
  const now = Date.now()
  if (
    !parsed.success ||
    parsed.data.issuedAt > now + MAX_CLOCK_SKEW ||
    parsed.data.issuedAt < now - REQUEST_LIFETIME
  )
    throw new DataError("VALIDATION", { reason: "invalidOrExpiredRequest" })
}

export function hashRequestPayload(payload: unknown) {
  return sha256Hex(new TextEncoder().encode(canonicalJson(payload)))
}

export async function hashReplacementPayload(
  config: Config,
  input: WriteRequest & { image?: Blob }
) {
  // 保留已有回执的哈希格式，图片读取在事务开始前完成。
  const imageHash = input.image
    ? await sha256Hex(new Uint8Array(await input.image.arrayBuffer()))
    : null
  return hashRequestPayload({
    config,
    imageHash,
    imageType: input.image?.type,
    issuedAt: input.issuedAt,
    expectedRevision: input.expectedRevision,
  })
}

export class RequestReceipts {
  private readonly repository: EntryRepository
  private lastReceiptCleanup = 0

  constructor(repository: EntryRepository) {
    this.repository = repository
  }

  async pruneRequests() {
    const now = Date.now()
    if (now - this.lastReceiptCleanup < RECEIPT_CLEANUP_INTERVAL) return
    this.lastReceiptCleanup = now
    try {
      await this.repository.mutate((entries) => ({
        updates: {},
        remove: Object.entries(entries)
          .filter(
            ([key, value]) =>
              key.startsWith("receipt:") &&
              typeof (value as { issuedAt?: unknown })?.issuedAt === "number" &&
              (value as { issuedAt: number }).issuedAt < now - REQUEST_LIFETIME
          )
          .map(([key]) => key),
        result: undefined,
      }))
    } catch (error) {
      this.lastReceiptCleanup = 0
      throw error
    }
  }

  commitRequest(
    input: WriteRequest,
    requestHash: string,
    prepare: (entries: Entries) => { updates: Entries; remove?: string[] },
    keys?: readonly string[]
  ): Promise<CommitReceipt> {
    const receiptKey = `receipt:${input.requestId}`
    return this.repository.mutate(
      (entries) => {
        const previous = entries[receiptKey] as
          { requestHash?: unknown; receipt?: CommitReceipt } | undefined
        if (previous) {
          if (previous.requestHash !== requestHash || !previous.receipt)
            throw new DataError("VALIDATION", { reason: "reusedRequestId" })
          return { updates: {}, result: previous.receipt }
        }
        if (entries[REVISION_KEY] !== input.expectedRevision)
          throw new DataError("CONFLICT", {
            currentRevision: entries[REVISION_KEY],
          })
        const { updates, remove } = prepare(entries)
        const revisions = documentRevisions(updates)
        const receipt = {
          requestId: input.requestId,
          revision: crypto.randomUUID(),
          documentRevisions: revisions,
        }
        return {
          updates: {
            ...updates,
            ...revisionEntries(revisions),
            [REVISION_KEY]: receipt.revision,
            [receiptKey]: { requestHash, issuedAt: input.issuedAt, receipt },
          },
          result: receipt,
          remove,
        }
      },
      keys ? [...keys, REVISION_KEY, receiptKey, "omt.migrations"] : undefined
    )
  }
}
