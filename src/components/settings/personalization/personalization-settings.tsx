import type { TabSize } from "@/lib/grid/types"
import BasicPane from "./basic-pane"
import FolderPane from "./folder-pane"
import TabsPane from "./tabs-pane"

export default function PersonalizationSettings({
  pane,
  size,
}: {
  pane: "appearance" | "tabs" | "folders"
  size?: TabSize
}) {
  if (pane === "folders") return <FolderPane />
  if (pane === "tabs") return <TabsPane size={size} />
  return (
    <section className="relative isolate min-h-full space-y-4">
      <BasicPane />
    </section>
  )
}
