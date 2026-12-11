import { useEffect, useState } from "react"
import { i18n } from "@/i18n"
import { toast } from "@/stores/toast-store"
import {
  authorizeWebdav,
  type WebdavConnection,
} from "@/application/sync/backends/webdav/client"
import {
  readWebdavSettings,
  removeWebdavSettings,
  saveWebdavSettings,
  subscribeWebdavSettings,
  type SavedWebdav,
} from "@/application/sync/backends/webdav/settings"
import { DEFAULT_SNAPSHOT_LIMIT } from "@/lib/sync/model"
import type { DataSettingsState } from "../../use-data-settings"

const emptyConnection: WebdavConnection = {
  url: "",
  username: "",
  password: "",
}

export function useWebdavSettings(state: DataSettingsState) {
  const [webdavOpen, setWebdavOpen] = useState(false)
  const [connection, setConnection] = useState(emptyConnection)
  const [saved, setSaved] = useState<SavedWebdav | null>(null)
  const [snapshotLimit, setSnapshotLimit] = useState(DEFAULT_SNAPSHOT_LIMIT)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    let loadVersion = 0
    async function load() {
      const version = ++loadVersion
      try {
        const { connection, saved } = await readWebdavSettings()
        if (!active || version !== loadVersion) return
        setConnection(connection ?? emptyConnection)
        setSaved(saved ?? null)
        setSnapshotLimit(saved?.snapshotLimit ?? DEFAULT_SNAPSHOT_LIMIT)
      } catch {
        if (active && version === loadVersion)
          toast(i18n.t("settings.data.loadFailed"), "error")
      } finally {
        if (active && version === loadVersion) setReady(true)
      }
    }
    void load()
    const unsubscribe = subscribeWebdavSettings(load)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  async function connect() {
    try {
      const normalized = await authorizeWebdav(connection)
      const result = await saveWebdavSettings(
        { ...connection, ...normalized },
        snapshotLimit
      )
      setSaved(result)
      setConnection(result)
      state.connectionStatus(true)
      setWebdavOpen(false)
    } catch (error) {
      state.connectionStatus(false)
      throw error
    }
  }

  async function remove() {
    if (!state.removeOpen || !saved) return
    await removeWebdavSettings()
    state.setRemoveOpen(false)
    state.connectionStatus(false)
    setSaved(null)
    setConnection(emptyConnection)
    setSnapshotLimit(DEFAULT_SNAPSHOT_LIMIT)
  }

  function changeWebdavOpen(open: boolean) {
    if (state.busy) return
    if (open && saved) {
      setConnection(saved)
      setSnapshotLimit(saved.snapshotLimit)
    }
    setWebdavOpen(open)
  }

  function updateConnection(changes: Partial<WebdavConnection>) {
    setConnection((current) => ({ ...current, ...changes }))
  }

  return {
    ...state,
    ready: state.ready && ready,
    webdavOpen,
    setWebdavOpen: changeWebdavOpen,
    connection,
    updateConnection,
    saved,
    snapshotLimit,
    setSnapshotLimit,
    connect,
    remove,
  }
}

export type WebdavSettingsState = ReturnType<typeof useWebdavSettings>
