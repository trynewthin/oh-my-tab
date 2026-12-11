import type { ReactNode } from "react"
import type { DataSettingsState } from "../../use-data-settings"
import { useWebdavSettings } from "./use-webdav-settings"
import WebdavDialog from "./webdav-dialog"
import WebdavRemoveDialog from "./webdav-remove-dialog"
import WebdavRow from "./webdav-row"

export default function WebdavSettings({
  state,
  children,
}: {
  state: DataSettingsState
  children: ReactNode
}) {
  const webdav = useWebdavSettings(state)
  return (
    <>
      <WebdavRow state={webdav}>{children}</WebdavRow>
      <WebdavDialog state={webdav} />
      <WebdavRemoveDialog state={webdav} />
    </>
  )
}
