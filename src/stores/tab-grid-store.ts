import { project } from "@/lib/data/projection"
import type { LayoutState } from "@/lib/grid/grid-layout"
import { sanitizePersisted } from "@/lib/grid/persisted"
import { create } from "zustand"

type TabGridState = LayoutState & { mockDataVersion: number }

export const useTabGridStore = create<TabGridState>()(
  project(
    (): TabGridState => ({
      mockDataVersion: 0,
      layouts: {},
      items: [],
    }),
    {
      section: "grid",
      // lastLayoutColumns stays tab-local: persisting it makes tabs with
      // different column counts overwrite each other in a ping-pong loop.
      partialize: ({ items, layouts, mockDataVersion }) => ({
        items,
        layouts,
        mockDataVersion,
      }),
      merge: (persisted, current) => {
        if (persisted == null) return current
        // 演示数据由应用启动流程写入，恢复时只读取已保存的数据。
        return {
          ...current,
          ...sanitizePersisted(persisted),
        }
      },
    }
  )
)
