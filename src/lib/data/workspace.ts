import { configSchema, defaultConfig, type Config } from "@/lib/data/config"
import { DataError } from "@/lib/data/errors"
import {
  REVISION_KEY,
  documentKeys,
  documentRevisionKey,
  documentRevisions,
  isAssetKey,
  revisionEntries,
  type WorkspaceSection,
} from "@/lib/data/keys"
import { STORAGE_VERSION } from "@/lib/data/version"
import type { Entries, EntryRepository } from "@/lib/data/repository"
import { assertWritable } from "@/lib/data/writable"
import {
  applyWorkspaceCommand,
  workspaceCommandSchema,
  workspaceCommandMetadata,
  type WorkspaceCommand,
} from "@/lib/data/commands"
import {
  canonicalJson,
  extractInlineDataUrlImage,
  validateImageBlob,
} from "@/lib/data/codec"
import { encodeEnvelope, inspectEnvelope } from "@/lib/data/envelope"
import { sanitizeState } from "@/lib/data/sanitize"

import {
  assertRequest,
  hashRequestPayload,
  hashReplacementPayload,
  RequestReceipts,
  type CommitReceipt,
} from "@/lib/data/idempotency"
import { collectUnreferencedAssetIds } from "@/lib/data/asset-gc"

export type { CommitReceipt } from "@/lib/data/idempotency"

export type WorkspaceView = { config: Config; revision: string | undefined }
export type WorkspaceSnapshot = WorkspaceView & { image?: Blob }
export type ReplaceWorkspace = {
  requestId: string
  issuedAt: number
  expectedRevision: string | undefined
  config: Config
  image?: Blob
}
export type WorkspaceReadIssue = {
  section: WorkspaceSection
  reason: "partial" | "unreadable"
}
export type SectionView<K extends WorkspaceSection> = {
  data: Pick<Config, K>
  revision: string | undefined
  documentRevisions: Partial<Record<K, string>>
  issues: WorkspaceReadIssue[]
}
export type RestorePreview = WorkspaceView & {
  image?: Blob
  changedSections: (keyof Omit<Config, "version">)[]
}

export function configEntries(config: Config): Entries {
  return Object.fromEntries(
    Object.entries(documentKeys).map(([field, key]) => [
      key,
      encodeEnvelope(config[field as keyof typeof documentKeys]),
    ])
  )
}

export function configFromEntries(
  entries: Entries,
  fallback = defaultConfig()
): Config {
  const value: Record<string, unknown> = { ...fallback }
  for (const [field, key] of Object.entries(documentKeys)) {
    const envelope = inspectEnvelope(entries[key])
    if (envelope.status === "missing") continue
    if (envelope.status === "invalid")
      throw new DataError("VALIDATION", { key })
    if (
      envelope.status === "unsupported-version" ||
      envelope.version !== STORAGE_VERSION
    )
      throw new DataError("UNSUPPORTED_VERSION", { key })
    value[field] = envelope.state
  }
  const parsed = configSchema.safeParse(value)
  if (!parsed.success) throw new DataError("VALIDATION", parsed.error.issues)
  return parsed.data
}

function cloneInput<T>(value: T): T {
  try {
    return structuredClone(value)
  } catch {
    throw new DataError("VALIDATION", { reason: "unserializableInput" })
  }
}

export class WorkspaceService {
  private readonly repository: EntryRepository
  private readonly defaults: Config
  private readonly receipts: RequestReceipts

  constructor(repository: EntryRepository, defaults = defaultConfig()) {
    this.repository = repository
    this.receipts = new RequestReceipts(repository)
    this.defaults = configSchema.parse(cloneInput(defaults))
  }

  subscribe(listener: (sections: WorkspaceSection[]) => void) {
    return this.repository.subscribe((keys) => {
      const sections = (Object.keys(documentKeys) as WorkspaceSection[]).filter(
        (section) => keys.includes(documentKeys[section])
      )
      if (sections.length) listener(sections)
    })
  }

  async initialize(): Promise<WorkspaceSection[]> {
    const defaults = configEntries(this.defaults)
    return this.repository.mutate(
      (entries) => {
        if (
          typeof entries["omt.migrations"] === "number" &&
          (entries["omt.migrations"] as number) > STORAGE_VERSION
        )
          return { updates: {}, result: [] }
        const updates = Object.fromEntries(
          Object.entries(defaults).filter(([key]) => entries[key] == null)
        )
        const created = (
          Object.keys(documentKeys) as WorkspaceSection[]
        ).filter((section) => Object.hasOwn(updates, documentKeys[section]))
        if (!created.length) return { updates, result: created }
        return {
          updates: {
            ...updates,
            ...revisionEntries(documentRevisions(updates)),
            [REVISION_KEY]: crypto.randomUUID(),
          },
          result: created,
        }
      },
      [...Object.values(documentKeys), "omt.migrations"]
    )
  }

  async read(): Promise<WorkspaceView> {
    const entries = await this.repository.read()
    return {
      config: configFromEntries(entries, this.defaults),
      revision: entries[REVISION_KEY] as string | undefined,
    }
  }

  async readSections<K extends WorkspaceSection>(
    sections: readonly K[]
  ): Promise<SectionView<K>> {
    if (sections.some((section) => !Object.hasOwn(documentKeys, section)))
      throw new DataError("VALIDATION")
    const entries = await this.repository.read([
      REVISION_KEY,
      ...sections.flatMap((section) => [
        documentKeys[section],
        documentRevisionKey(section),
      ]),
    ])
    const data: Partial<Config> = {}
    const revisions: Partial<Record<K, string>> = {}
    const issues: WorkspaceReadIssue[] = []
    for (const section of sections) {
      const key = documentKeys[section]
      const envelope = inspectEnvelope(entries[key], STORAGE_VERSION, {
        strict: false,
        legacyUnversioned: true,
      })
      const sanitized = sanitizeState(
        key,
        envelope.status === "ok" ? envelope.state : undefined
      )
      const candidate = sanitized.ok
        ? { ...this.defaults[section], ...sanitized.state }
        : this.defaults[section]
      const parsed = configSchema.shape[section].safeParse(candidate)
      Object.assign(data, {
        [section]: parsed.success ? parsed.data : this.defaults[section],
      })
      revisions[section] = entries[documentRevisionKey(section)] as
        string | undefined
      if (envelope.status !== "missing") {
        if (!sanitized.ok || !parsed.success)
          issues.push({ section, reason: "unreadable" })
        else if (
          envelope.status !== "ok" ||
          envelope.version !== STORAGE_VERSION ||
          !configSchema.shape[section].safeParse({
            ...this.defaults[section],
            ...(envelope.state as object),
          }).success
        )
          issues.push({ section, reason: "partial" })
      }
    }
    return {
      data: structuredClone(data) as Pick<Config, K>,
      revision: entries[REVISION_KEY] as string | undefined,
      documentRevisions: revisions,
      issues,
    }
  }

  async capture(): Promise<WorkspaceSnapshot> {
    // The repository reads the full set in one readonly transaction, including
    // the referenced resource. Hashing/encoding happens after the transaction.
    const entries = await this.repository.read()
    const config = configFromEntries(entries, this.defaults)
    let image: Blob | undefined
    const id = config.home.backgroundImage
    if (id) {
      const asset = entries[id] as { value?: unknown } | undefined
      if (asset?.value instanceof Blob) image = asset.value
      else {
        try {
          image = extractInlineDataUrlImage(asset?.value)
        } catch {
          throw new DataError("VALIDATION", { reason: "invalidImage" })
        }
        if (!image) throw new DataError("MISSING_ASSET", { id })
      }
      config.home.backgroundImage = null
    }
    return {
      config,
      image,
      revision: entries[REVISION_KEY] as string | undefined,
    }
  }

  async previewRestore(candidate: {
    config: Config
    image?: Blob
  }): Promise<RestorePreview> {
    const parsed = configSchema.safeParse(cloneInput(candidate.config))
    if (!parsed.success) throw new DataError("VALIDATION", parsed.error.issues)
    if (candidate.image && !validateImageBlob(candidate.image))
      throw new DataError("VALIDATION", { reason: "invalidImage" })
    const current = await this.readSections(
      Object.keys(documentKeys) as WorkspaceSection[]
    )
    const config = parsed.data
    const changedSections = (
      Object.keys(documentKeys) as (keyof typeof documentKeys)[]
    ).filter(
      (section) =>
        current.issues.some((issue) => issue.section === section) ||
        canonicalJson(current.data[section]) !==
          canonicalJson(config[section]) ||
        (section === "home" && candidate.image !== undefined)
    )
    return {
      config,
      image: candidate.image,
      revision: current.revision,
      changedSections,
    }
  }

  applyRestore(
    preview: Pick<RestorePreview, "config" | "image" | "revision">,
    request: { requestId: string; issuedAt: number }
  ) {
    return this.replace({
      ...request,
      config: preview.config,
      image: preview.image,
      expectedRevision: preview.revision,
    })
  }

  async replace(input: ReplaceWorkspace): Promise<CommitReceipt> {
    input = cloneInput(input)
    assertRequest(input)
    const parsed = configSchema.safeParse(input.config)
    if (!parsed.success) throw new DataError("VALIDATION", parsed.error.issues)
    const config = parsed.data
    // Validate and hash binary data outside IndexedDB's transaction lifetime.
    if (input.image && !validateImageBlob(input.image))
      throw new DataError("VALIDATION", { reason: "invalidImage" })
    const requestHash = await hashReplacementPayload(config, input)
    return this.receipts.commitRequest(input, requestHash, (entries) => {
      assertWritable(entries, Object.values(documentKeys))
      const assets: Entries = {}
      if (input.image) {
        const id = `asset:${crypto.randomUUID()}`
        assets[id] = { createdAt: Date.now(), value: input.image }
        config.home.backgroundImage = id
      }
      if (
        config.home.backgroundImage &&
        !assets[config.home.backgroundImage] &&
        !entries[config.home.backgroundImage]
      )
        throw new DataError("MISSING_ASSET", {
          id: config.home.backgroundImage,
        })
      return { updates: { ...configEntries(config), ...assets } }
    })
  }

  async execute(input: {
    requestId: string
    issuedAt: number
    expectedRevision: string | undefined
    command: WorkspaceCommand
  }): Promise<CommitReceipt> {
    input = cloneInput(input)
    assertRequest(input)
    const parsed = workspaceCommandSchema.safeParse(input.command)
    if (!parsed.success) throw new DataError("VALIDATION", parsed.error.issues)
    const command = parsed.data
    const { sections, referencedAssetId, clearsBackgroundAsset } =
      workspaceCommandMetadata(command)
    if (referencedAssetId && !isAssetKey(referencedAssetId))
      throw new DataError("VALIDATION", { id: referencedAssetId })
    const keys = sections.map((section) => documentKeys[section])
    const hash = await hashRequestPayload({
      command,
      expectedRevision: input.expectedRevision,
      issuedAt: input.issuedAt,
    })
    await this.receipts.pruneRequests()
    return this.receipts.commitRequest(
      input,
      hash,
      (entries) => {
        assertWritable(entries, keys)
        let baseline = this.defaults
        const rescue: Entries = {}
        for (const section of sections) {
          const key = documentKeys[section]
          const envelope = inspectEnvelope(entries[key], STORAGE_VERSION, {
            legacyUnversioned: true,
          })
          const state = envelope.status === "ok" ? envelope.state : undefined
          const sanitized = sanitizeState(key, state)
          const candidate = sanitized.ok
            ? { ...this.defaults[section], ...sanitized.state }
            : this.defaults[section]
          const current = configSchema.shape[section].safeParse(candidate)
          baseline = {
            ...baseline,
            [section]: current.success ? current.data : this.defaults[section],
          }
          if (
            entries[key] != null &&
            (!sanitized.ok ||
              !current.success ||
              canonicalJson(state) !== canonicalJson(current.data))
          )
            rescue[`rescue:${key}`] = entries[key]
        }
        const changed = configSchema.safeParse(
          applyWorkspaceCommand(baseline, command)
        )
        if (!changed.success)
          throw new DataError("VALIDATION", changed.error.issues)
        if (referencedAssetId && !entries[referencedAssetId])
          throw new DataError("MISSING_ASSET", { id: referencedAssetId })
        const encoded = configEntries(changed.data)
        const previousBackground = baseline.home.backgroundImage
        const remove =
          clearsBackgroundAsset && previousBackground
            ? collectUnreferencedAssetIds(
                { ...entries, [documentKeys.home]: encoded[documentKeys.home] },
                [previousBackground],
                rescue
              )
            : []

        return {
          updates: {
            ...rescue,
            ...Object.fromEntries(keys.map((key) => [key, encoded[key]])),
          },
          remove,
        }
      },
      clearsBackgroundAsset
        ? undefined
        : [...keys, ...(referencedAssetId ? [referencedAssetId] : [])]
    )
  }
}
