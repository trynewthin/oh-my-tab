import FolderCreateDialog from "@/components/grid/tiles/folder/folder-create-dialog"
import TabCreateDialog from "@/components/grid/tiles/bookmark/tab-create-dialog"

export default function SystemCreateDialog({
  kind,
  onClose,
}: {
  kind: "tab" | "folder"
  onClose: () => void
}) {
  return kind === "tab" ? (
    <TabCreateDialog onClose={onClose} onSaved={onClose} />
  ) : (
    <FolderCreateDialog onClose={onClose} onSaved={onClose} />
  )
}
