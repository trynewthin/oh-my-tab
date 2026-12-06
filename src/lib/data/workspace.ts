import { configSchema, defaultConfig, type Config } from "./config"
import { DataError } from "./errors"
import {
  REVISION_KEY,
  documentKeys,
  documentRevisionKey,
  documentRevisions,
  revisionEntries,
  type WorkspaceSection,
} from "./keys"
import { STORAGE_VERSION } from "@/lib/data-version"
import type { Entries, EntryRepository } from "./repository"
import { assertWritable } from "./writable"
import {
  applyWorkspaceCommand,
  workspaceCommandSchema,
  writeRequestSchema,
  type WorkspaceCommand,
} from "./commands"
import {
  canonicalJson,
  extractInlineDataUrlImage,
  sha256Hex,
  validateImageBlob,
} from "@/lib/data/codec"
import { encodeEnvelope, inspectEnvelope } from "@/lib/data/envelope"
import { sanitizeState } from "@/lib/sanitize"

export type WorkspaceView = { config: Config; revision: string | undefined }
export type WorkspaceSnapshot = WorkspaceView & { image?: Blob }
export type ReplaceWorkspace = {
  requestId: string
  issuedAt: number
  expectedRevision: string | undefined
  config: Config
  image?: Blob
}
export type CommitReceipt = {
  requestId: string
  revision: string
  documentRevisions: Partial<Record<WorkspaceSection, string>>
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
const REQUEST_LIFETIME = 24 * 60 * 60 * 1000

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

function assertRequest(input: unknown) {
  const parsed = writeRequestSchema.safeParse(input)
  if (
    !parsed.success ||
    parsed.data.issuedAt > Date.now() + 300000 ||
    parsed.data.issuedAt < Date.now() - REQUEST_LIFETIME
  )
    throw new DataError("VALIDATION", { reason: "invalidOrExpiredRequest" })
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

  constructor(repository: EntryRepository, defaults = defaultConfig()) {
    this.repository = repository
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
    const imageHash = input.image
      ? await sha256Hex(new Uint8Array(await input.image.arrayBuffer()))
      : null
    const requestHash = await sha256Hex(
      new TextEncoder().encode(
        canonicalJson({
          config,
          imageHash,
          imageType: input.image?.type,
          issuedAt: input.issuedAt,
          expectedRevision: input.expectedRevision,
        })
      )
    )
    return this.commitRequest(input, requestHash, (entries) => {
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
    const sections =
      command.type === "workspace.reset"
        ? resetSections(command.categories)
        : commandSections[command.type]
    const keys = sections.map((section) => documentKeys[section])
    const image =
      command.type === "settings.patch"
        ? command.patch.backgroundImage
        : undefined
    const hash = await sha256Hex(
      new TextEncoder().encode(
        canonicalJson({
          command,
          expectedRevision: input.expectedRevision,
          issuedAt: input.issuedAt,
        })
      )
    )
    await this.pruneRequests()
    return this.commitRequest(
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
        if (image && !entries[image])
          throw new DataError("MISSING_ASSET", { id: image })
        const encoded = configEntries(changed.data)
        const remove: string[] = []
        if (
          command.type === "workspace.reset" &&
          command.categories.includes("background") &&
          baseline.home.backgroundImage
        ) {
          const id = baseline.home.backgroundImage
          const rescued = inspectEnvelope(
            entries["rescue:omt.home-settings"],
            STORAGE_VERSION,
            { strict: false, legacyUnversioned: true }
          )
          // 无法判定救援副本是否引用图片时，保留资源。
          if (
            rescued.status === "missing" ||
            (rescued.status === "ok" &&
              (rescued.state as { backgroundImage?: unknown } | null)
                ?.backgroundImage !== id)
          )
            remove.push(id)
        }
        return {
          updates: {
            ...rescue,
            ...Object.fromEntries(keys.map((key) => [key, encoded[key]])),
          },
          remove,
        }
      },
      [...keys, "rescue:omt.home-settings", ...(image ? [image] : [])]
    )
  }

  private lastReceiptCleanup = 0

  private async pruneRequests() {
    if (Date.now() - this.lastReceiptCleanup < 3600000) return
    this.lastReceiptCleanup = Date.now()
    try {
      await this.repository.mutate((entries) => ({
        updates: {},
        remove: Object.entries(entries)
          .filter(
            ([key, value]) =>
              key.startsWith("receipt:") &&
              typeof (value as { issuedAt?: unknown })?.issuedAt === "number" &&
              (value as { issuedAt: number }).issuedAt <
                Date.now() - REQUEST_LIFETIME
          )
          .map(([key]) => key),
        result: undefined,
      }))
    } catch (error) {
      this.lastReceiptCleanup = 0
      throw error
    }
  }

  private commitRequest(
    input: {
      requestId: string
      issuedAt: number
      expectedRevision: string | undefined
    },
    requestHash: string,
    prepare: (entries: Entries) => { updates: Entries; remove?: string[] },
    keys?: string[]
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

function resetSections(categories: string[]): WorkspaceSection[] {
  return [
    ...new Set(
      categories.flatMap((category): WorkspaceSection[] => {
        if (category === "preferences") return ["home", "theme", "search"]
        if (category === "background") return ["home"]
        if (category === "bookmarks") return ["grid"]
        return ["garden"]
      })
    ),
  ]
}

const commandSections: Record<
  Exclude<WorkspaceCommand["type"], "workspace.reset">,
  WorkspaceSection[]
> = {
  "settings.patch": ["home"],
  "theme.set": ["theme"],
  "search.configure": ["search"],
  "grid.replace": ["grid"],
  "grid.move": ["grid"],
  "bookmark.rename": ["grid"],
  "task.set-completed": ["grid"],
  "garden.configure": ["garden"],
  "onboarding.set-seen": ["onboarding"],
  "garden.update-widget": ["garden", "grid"],
}
