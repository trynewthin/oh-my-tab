import { useState } from "react"
import { ArrowsClockwise } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  readSyncHistory,
  applySnapshot as applySyncSnapshot,
  deleteSnapshot,
  renameSnapshot as renameSyncSnapshot,
  resetSyncIndex,
  type SyncHistory,
} from "@/application/sync"
import type { SyncSnapshot } from "@/lib/sync/history"
import { snapshotName } from "@/lib/sync/model"
import { toast } from "@/stores/toast-store"
import SettingItem from "../../shared/setting-item"
import SyncSnapshotList from "./sync-snapshot-list"
import type { DataSettingsState } from "../use-data-settings"

export default function SyncSnapshots({ state }: { state: DataSettingsState }) {
  const { t } = useTranslation()
  const {
    syncIdentity,
    busy,
    ready,
    pending,
    syncPlan,
    removeOpen,
    run,
    createSnapshot,
  } = state
  const [open, setOpen] = useState(false)
  const [history, setHistory] = useState<SyncHistory | null>(null)
  const [applying, setApplying] = useState<SyncSnapshot | null>(null)
  const [target, setTarget] = useState<SyncSnapshot | null>(null)
  const [editing, setEditing] = useState<SyncSnapshot | null>(null)
  const [name, setName] = useState("")
  const disabled =
    busy || !ready || !syncIdentity || !!pending || !!syncPlan || removeOpen
  async function refresh() {
    setHistory(await readSyncHistory())
  }
  async function resetIndex() {
    await resetSyncIndex()
    toast(t("settings.webdav.indexReset"), "success")
    await refresh()
  }
  async function removeSnapshot() {
    if (!history || !target) return
    try {
      const result = await deleteSnapshot(history, target.id)
      setHistory(result.history)
      setTarget(null)
      toast(
        t(
          result.cleanupComplete
            ? "settings.webdav.snapshotDeleted"
            : "settings.webdav.snapshotCleanupFailed"
        ),
        result.cleanupComplete ? "success" : "warning"
      )
    } catch (error) {
      setTarget(null)
      setHistory(null)
      await refresh().catch(() => {})
      throw error
    }
  }
  async function applySnapshot() {
    if (!history || !applying) return
    try {
      await applySyncSnapshot(history, applying.id)
      setApplying(null)
      window.location.reload()
    } catch (error) {
      setApplying(null)
      setHistory(null)
      await refresh().catch(() => {})
      throw error
    }
  }
  async function renameSnapshot() {
    if (!history || !editing) return
    try {
      const result = await renameSyncSnapshot(history, editing.id, name)
      setHistory(result.history)
      setEditing(null)
      if (result.changed)
        toast(
          t(
            result.cleanupComplete
              ? "settings.webdav.snapshotRenamed"
              : "settings.webdav.snapshotRenameCleanupFailed"
          ),
          result.cleanupComplete ? "success" : "warning"
        )
    } catch (error) {
      setEditing(null)
      setHistory(null)
      await refresh().catch(() => {})
      throw error
    }
  }
  return (
    <>
      <SettingItem
        label={t("settings.webdav.snapshots")}
        description={t("settings.webdav.snapshotsHint")}
      >
        <Button
          variant="outline"
          aria-label={t("settings.webdav.manageSnapshots")}
          disabled={disabled}
          onClick={() => {
            setOpen(true)
            setHistory(null)
            void run(refresh)
          }}
        >
          {t("settings.common.manage")}
        </Button>
      </SettingItem>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value)
        }}
      >
        <DialogContent
          className="max-h-[85svh] overflow-y-auto sm:max-w-lg"
          aria-describedby={undefined}
          headerAction={
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await createSnapshot()
                  await refresh()
                })
              }
            >
              <ArrowsClockwise aria-hidden="true" />
              {t("settings.webdav.createSnapshot")}
            </Button>
          }
        >
          <DialogTitle className="pr-36">
            {t("settings.webdav.snapshots")}
          </DialogTitle>
          {history?.indexCorrupt && (
            <div
              role="alert"
              className="rounded-(--ui-radius-control) border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <p>{t("settings.webdav.indexCorrupt")}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={busy}
                onClick={() => void run(resetIndex)}
              >
                {t("settings.webdav.resetIndex")}
              </Button>
            </div>
          )}
          {history ? (
            <SyncSnapshotList
              snapshots={history.snapshots}
              busy={busy}
              onApply={setApplying}
              onDelete={setTarget}
              onRename={(snapshot) => {
                setEditing(snapshot)
                setName(snapshotName(snapshot))
              }}
            />
          ) : busy ? (
            <p
              role="status"
              className="py-6 text-center text-sm text-muted-foreground"
            >
              {t("settings.webdav.loadingSnapshots")}
            </p>
          ) : (
            <Button variant="outline" onClick={() => void run(refresh)}>
              {t("settings.webdav.reloadSnapshots")}
            </Button>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!editing}
        onOpenChange={(value) => {
          if (!value && !busy) setEditing(null)
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{t("settings.webdav.renameSnapshotTitle")}</DialogTitle>
          <SettingItem
            label={t("settings.webdav.snapshotName")}
            htmlFor="sync-snapshot-name"
            description={t("settings.webdav.snapshotNameHint")}
          >
            <Input
              id="sync-snapshot-name"
              maxLength={80}
              value={name}
              disabled={busy}
              onChange={(event) => setName(event.target.value)}
            />
          </SettingItem>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setEditing(null)}
            >
              {t("settings.common.cancel")}
            </Button>
            <Button
              disabled={
                busy ||
                !name.trim() ||
                !editing ||
                name.trim() === snapshotName(editing)
              }
              onClick={() => void run(renameSnapshot)}
            >
              {t("settings.webdav.saveSnapshotName")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!applying}
        onOpenChange={(value) => {
          if (!value && !busy) setApplying(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("settings.webdav.applySnapshotTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.webdav.applySnapshotDescription", {
                snapshot: applying ? snapshotName(applying) : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>
              {t("settings.common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={busy || !applying}
              onClick={() => void run(applySnapshot)}
            >
              {t("settings.webdav.confirmApplySnapshot")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={!!target}
        onOpenChange={(value) => {
          if (!value && !busy) setTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("settings.webdav.deleteSnapshotTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.webdav.deleteSnapshotDescription", {
                snapshot: target ? snapshotName(target) : "",
              })}
              {target && target.id === history?.snapshots[0]?.id && (
                <span className="mt-2 block">
                  {t(
                    history?.snapshots.length === 1
                      ? "settings.webdav.deleteLastSnapshotNotice"
                      : "settings.webdav.deleteLatestSnapshotNotice"
                  )}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>
              {t("settings.common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy || !target}
              onClick={() => void run(removeSnapshot)}
            >
              {t("settings.webdav.confirmRemove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
