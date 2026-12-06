import { DataError, type DataErrorCode } from "@/lib/data/errors"

export type StorageErrorEvent = {
  code: DataErrorCode | "WRITE_FAILED"
  error: unknown
}

export const withWriteLock = <T>(operation: () => Promise<T>) =>
  navigator.locks.request("omt-write", operation)

// 本地队列按提交顺序运行，浏览器锁负责串行化跨页面写入。
export function createWriteCoordinator(
  normalizeQueuedError: (error: unknown) => unknown = (error) => error
) {
  let writeTail = Promise.resolve()
  let writeFailure: { error: unknown } | undefined
  const writeDrains = new Set<() => Promise<void>>()
  const resetListeners = new Set<() => void>()
  const errorListeners = new Set<(event: StorageErrorEvent) => void>()
  const reportedErrors = new WeakSet<object>()

  function subscribeStorageErrors(
    listener: (event: StorageErrorEvent) => void
  ) {
    errorListeners.add(listener)
    return () => {
      errorListeners.delete(listener)
    }
  }

  function emitStorageError(error: unknown) {
    if (error && typeof error === "object") {
      if (reportedErrors.has(error)) return false
      reportedErrors.add(error)
    }
    const event: StorageErrorEvent = {
      code: error instanceof DataError ? error.code : "WRITE_FAILED",
      error,
    }
    for (const listener of errorListeners) {
      try {
        listener(event)
      } catch {
        // 单个订阅者的异常不影响其他订阅者。
      }
    }
    return true
  }

  function enqueueWrite<T>(
    operation: () => Promise<T>,
    onError: (error: unknown) => void = emitStorageError
  ): Promise<T> {
    const run = writeTail
      .then(() => withWriteLock(operation))
      .catch((error: unknown) => {
        writeFailure = { error }
        try {
          onError(error)
        } catch {
          // 保留写入失败的原始错误。
        }
        throw error
      })
    writeTail = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }

  async function drainQueuedWrites() {
    await writeTail
    if (writeFailure) {
      const { error } = writeFailure
      writeFailure = undefined
      throw normalizeQueuedError(error)
    }
  }

  function registerWriteDrain(drain: () => Promise<void>) {
    writeDrains.add(drain)
    return () => {
      writeDrains.delete(drain)
    }
  }

  async function drainWrites() {
    let failure: { error: unknown } | undefined
    for (const drain of writeDrains) {
      try {
        await drain()
      } catch (error) {
        failure ??= { error }
      }
    }
    try {
      await drainQueuedWrites()
    } catch (error) {
      failure ??= { error }
    }
    if (failure) throw failure.error
  }

  function registerStorageReset(listener: () => void) {
    resetListeners.add(listener)
    return () => {
      resetListeners.delete(listener)
    }
  }

  function notifyStorageReset() {
    resetListeners.forEach((listener) => listener())
  }

  return {
    enqueueWrite,
    drainQueuedWrites,
    drainWrites,
    registerWriteDrain,
    registerStorageReset,
    notifyStorageReset,
    subscribeStorageErrors,
    emitStorageError,
  }
}
