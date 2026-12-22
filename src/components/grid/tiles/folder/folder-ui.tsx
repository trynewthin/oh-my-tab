import { useCollectionMaterial } from "@/components/grid/shared/use-tab-style"
import ComponentBackground from "@/components/grid/shared/component-background"
import type { BurningFrameScope } from "@/components/effects/burning-clock"
import FolderBorder from "./folder-border"
import type { ComponentType } from "react"
import type { FolderTabRendererProps } from "./folder-tab-row"
import FolderTabStack from "./folder-tab-stack"
import type { FolderItem, TabEntry } from "@/lib/grid/types"
import {
  CollectionCardHeader,
  CollectionTitleButton,
} from "@/components/grid/shared/collection-header"
import { useTranslation } from "react-i18next"

export default function FolderUI({
  item,
  preview,
  effectScope,
  onOpen,
  DraggableTab,
  tabs,
}: {
  item: FolderItem
  preview: boolean
  effectScope?: BurningFrameScope
  onOpen: () => void
  DraggableTab?: ComponentType<FolderTabRendererProps>
  tabs?: TabEntry[]
}) {
  const { t } = useTranslation()
  const material = useCollectionMaterial(item)
  return (
    <>
      <ComponentBackground
        coupledMaterial={material}
        applyFolderShadow
        scope={effectScope}
        appearanceId={item.id}
        color={item.color}
        animated={!preview && !!item.dynamicEffect}
      />
      <div className="relative z-10 flex h-full w-full flex-col gap-1 overflow-hidden rounded-[inherit] px-2.5 pt-1.5 pb-2.5 text-left has-[>[role=region]:focus-visible]:ring-2 has-[>[role=region]:focus-visible]:ring-ring has-[>[role=region]:focus-visible]:ring-inset sm:gap-1.5 sm:px-3 sm:pt-2 sm:pb-3">
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          aria-label={t("grid.folder.open", { name: item.name })}
        />
        <CollectionCardHeader className="pr-2 pl-0.5 sm:pr-5 sm:pl-1">
          <CollectionTitleButton onClick={onOpen}>
            {item.name}
          </CollectionTitleButton>
        </CollectionCardHeader>
        {(tabs ?? item.tabs).length > 0 && (
          <FolderTabStack
            DraggableTab={DraggableTab}
            folder={item}
            material={material}
            tabs={tabs}
            topBleed={20}
            className="-mx-2.5 -mb-2.5 flex-1 px-2.5 pb-2.5 sm:-mx-3 sm:-mb-3 sm:px-3 sm:pb-3"
          />
        )}
      </div>
      <FolderBorder />
    </>
  )
}
