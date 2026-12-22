import { useCardFrameAttributes } from "@/components/grid/shared/use-card-frame"
import { useCollectionMaterial } from "@/components/grid/shared/use-tab-style"
import type { ComponentType } from "react"
import type { FolderTabRendererProps } from "./folder-tab-row"
import { FOLDER_GAP_ID } from "@/components/grid/shared/collection-gaps"
import type { FolderItem, TabEntry } from "@/lib/grid/types"
import {
  CollectionGrid,
  CollectionRow,
  CollectionViewport,
} from "@/components/grid/shared/collection-layout"
import { useTranslation } from "react-i18next"

export default function FolderExpandedGrid({
  folder,
  tabs,
  DraggableTab,
}: {
  folder: FolderItem
  tabs?: TabEntry[]
  DraggableTab: ComponentType<FolderTabRendererProps>
}) {
  const { t } = useTranslation()
  const material = useCollectionMaterial(folder)
  const visibleTabs = tabs ?? folder.tabs
  const rowFrame = useCardFrameAttributes("small")
  return (
    <CollectionViewport
      expanded
      data-folder-surface="dialog"
      data-folder-id={folder.id}
      label={t("grid.folder.tabsInside", { name: folder.name })}
      className="-mx-5 -mt-4 -mb-5 px-5 pt-4 pb-5 focus-visible:ring-inset"
    >
      <CollectionGrid
        {...rowFrame}
        expanded
        data-expanded-folder-grid
        data-expanded-collection-grid
      >
        {visibleTabs.map((tab, index) => (
          <CollectionRow
            key={tab.id}
            data-tab-id={tab.id === FOLDER_GAP_ID ? undefined : tab.id}
            className="relative h-12 rounded-(--ui-radius-tile) after:pointer-events-none after:absolute after:inset-0 after:z-20 after:rounded-[inherit] after:bg-card/55 after:opacity-[var(--stack-shade,0)]"
          >
            {tab.id === FOLDER_GAP_ID ? null : (
              <DraggableTab
                tab={tab}
                material={material}
                color={folder.color}
                folderId={folder.id}
                index={index}
                rowPitch={0}
                textureId={`${folder.id}:${tab.id}`}
                animated={!!folder.dynamicEffect}
                surface="dialog"
              />
            )}
          </CollectionRow>
        ))}
      </CollectionGrid>
    </CollectionViewport>
  )
}
