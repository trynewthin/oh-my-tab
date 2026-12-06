export type DataErrorCode =
  | "STORAGE_PERMISSION"
  | "WRITE_FAILED"
  | "VALIDATION"
  | "CONFLICT"
  | "UNSUPPORTED_VERSION"
  | "MISSING_ASSET"
  | "MIGRATION_BLOCKED"
  | "LEGACY_CHANGED"
  | "NOT_FOUND"

export class DataError extends Error {
  readonly code: DataErrorCode
  readonly details: unknown

  constructor(code: DataErrorCode, details?: unknown, message: string = code) {
    super(message)
    this.name = "WorkspaceDataError"
    this.code = code
    this.details = details
  }
}
