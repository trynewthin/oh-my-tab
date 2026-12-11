import { useEffect, useRef, useState } from "react"
import { i18n } from "@/i18n"
import { toast } from "@/stores/toast-store"
import {
  clearMigrationReport,
  readMigrationReport,
  localizeStorageError,
} from "@/application/storage-management"
import {
  checkSyncConnection,
  createSnapshot as createRemoteSnapshot,
  executeSync,
  prepareSync,
  readSyncSettings,
  saveSyncProvider,
  subscribeSyncSettings,
  type SyncPlan,
} from "@/application/sync"
import type { SyncDirection } from "@/lib/sync/model"
import type { SyncProviderId } from "@/lib/sync/providers"
import type { Pending } from "./data-settings-types"

export function useDataSettingsState() {
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const checkVersion = useRef(0)
  const [ready, setReady] = useState(false)
  const [syncProvider, setSyncProvider] = useState<SyncProviderId>("local")
  const [syncIdentity, setSyncIdentity] = useState<string | null>(null)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [connected, setConnected] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const [migrationIssues, setMigrationIssues] = useState(0)
  const [syncPlan, setSyncPlan] = useState<SyncPlan | null>(null)

  useEffect(() => {
    let active = true
    let loadVersion = 0
    async function load() {
      const version = ++loadVersion
      const check = ++checkVersion.current
      try {
        const { identity, provider } = await readSyncSettings()
        const report = await readMigrationReport().catch(() => [])
        if (!active || version !== loadVersion) return
        setMigrationIssues(report.length)
        setSyncProvider(provider)
        setSyncIdentity(identity)
        setConnected(false)
        setSyncPlan(null)
        setRemoveOpen(false)
        setReady(true)
        if (identity) {
          const connected = await checkSyncConnection(identity).catch(
            () => false
          )
          if (active && check === checkVersion.current) setConnected(connected)
        }
      } catch {
        if (active && version === loadVersion)
          toast(i18n.t("settings.data.loadFailed"), "error")
      } finally {
        if (active && version === loadVersion) setReady(true)
      }
    }
    void load()
    const unsubscribe = subscribeSyncSettings(load)
    const offline = () => {
      ++checkVersion.current
      setConnected(false)
    }
    window.addEventListener("offline", offline)
    return () => {
      active = false
      unsubscribe()
      window.removeEventListener("offline", offline)
    }
  }, [])

  async function run(action: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await action()
    } catch (cause) {
      const error = localizeStorageError(cause)
      toast(
        error instanceof Error
          ? error.message
          : i18n.t("settings.data.actionFailed"),
        "error"
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  function connectionStatus(connected: boolean) {
    ++checkVersion.current
    setConnected(connected)
  }
  async function checkConnection(expectedIdentity?: string) {
    const check = ++checkVersion.current
    try {
      const connected = await checkSyncConnection(expectedIdentity)
      if (check === checkVersion.current) setConnected(connected)
      return connected
    } catch (error) {
      if (check === checkVersion.current) setConnected(false)
      throw error
    }
  }
  async function finishSync(
    plan: SyncPlan,
    direction: Exclude<SyncDirection, "choose">,
    snapshotId?: string
  ) {
    try {
      const result = await executeSync(plan, direction, { snapshotId })
      setSyncPlan(null)
      if (result.restored) {
        window.location.reload()
        return
      }
      toast(
        i18n.t(
          result.cleanupComplete
            ? result.duplicate
              ? "settings.webdav.snapshotExists"
              : "settings.webdav.synced"
            : "settings.webdav.cleanupFailed"
        ),
        result.cleanupComplete ? "success" : "warning"
      )
    } catch (error) {
      setSyncPlan(null)
      throw error
    }
  }
  async function sync() {
    if (!syncIdentity) return
    if (!(await checkConnection(syncIdentity)))
      throw new Error(i18n.t("settings.webdav.connectionChanged"))
    const plan = await prepareSync(syncIdentity)
    if (plan.direction === "choose") setSyncPlan(plan)
    else await finishSync(plan, plan.direction)
  }
  async function createSnapshot() {
    if (!syncIdentity) return
    if (!(await checkConnection(syncIdentity)))
      throw new Error(i18n.t("settings.webdav.connectionChanged"))
    const result = await createRemoteSnapshot(syncIdentity)
    toast(
      i18n.t(
        result.cleanupComplete
          ? "settings.webdav.snapshotCreated"
          : "settings.webdav.cleanupFailed"
      ),
      result.cleanupComplete ? "success" : "warning"
    )
  }
  async function selectProvider(provider: SyncProviderId) {
    await run(async () => {
      await saveSyncProvider(provider)
      setSyncProvider(provider)
      setSyncPlan(null)
    })
  }
  function dismissMigrationReport() {
    void clearMigrationReport()
    setMigrationIssues(0)
  }
  return {
    busy,
    ready,
    syncProvider,
    selectProvider,
    migrationIssues,
    dismissMigrationReport,
    syncIdentity,
    removeOpen,
    setRemoveOpen,
    connected,
    connectionStatus,
    pending,
    setPending,
    syncPlan,
    setSyncPlan,
    run,
    sync,
    createSnapshot,
    finishSync,
  }
}
export type DataSettingsState = ReturnType<typeof useDataSettingsState>
