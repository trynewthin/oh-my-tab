import { useCardFrame, cardFrameAttributes } from "./use-card-frame"
import { useCollectionMaterial } from "@/components/grid/shared/use-tab-style"
import type { HomeMaterial } from "@/lib/material/registry"
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import {
  mountCollectionFlip,
  type ExpansionBounds,
} from "./collection-flip-animator"
import { Button } from "@/components/ui/button"
import CloseIcon from "@/components/ui/close-icon"
import ComponentBackground from "./component-background"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

export type ExpandedCollection = {
  kind: "todo" | "folder"
  id: string
  name: string
  color: string
  dynamicEffect?: boolean
  texture?: HomeMaterial
}

export type CollectionExpansionProps = {
  collection: ExpandedCollection
  closeLabel: string
  onClose: () => void
  suspended?: boolean
  backgroundAnimated?: boolean
  headerActions?: ReactNode
  border?: ReactNode
  children: ReactNode
}

export default function CollectionExpansion({
  collection,
  closeLabel,
  onClose,
  suspended = false,
  backgroundAnimated = true,
  headerActions,
  border,
  children,
  dragActive = false,
  bounds,
}: CollectionExpansionProps & {
  dragActive?: boolean
  bounds: ExpansionBounds
}) {
  const folder = collection.kind === "folder"
  const frame = useCardFrame(folder ? "folder" : "component")
  const material = useCollectionMaterial(collection)
  const backgroundType = useHomeSettingsStore((state) => state.backgroundType)
  const panelRef = useRef<HTMLElement | null>(null)
  const animation = useRef<ReturnType<typeof mountCollectionFlip> | null>(null)
  const closeRef = useRef(onClose)
  const titleId = useId()

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useLayoutEffect(() => {
    return () => {
      animation.current?.dispose()
      animation.current = null
    }
  }, [collection.id])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    if (animation.current) animation.current.resize(bounds)
    else animation.current = mountCollectionFlip(panel, collection.id, bounds)
  }, [collection.id, bounds])

  useLayoutEffect(() => {
    animation.current?.setSuspended(suspended)
  }, [suspended])

  const close = useCallback(() => {
    animation.current?.close(() => closeRef.current())
  }, [])

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (
        panelRef.current?.querySelector('[data-folder-interaction-open="true"]')
      )
        return
      if (
        !dragActive &&
        !suspended &&
        !panelRef.current?.contains(event.target as Node)
      )
        close()
    }
    function escape(event: KeyboardEvent) {
      if (
        panelRef.current?.querySelector('[data-folder-interaction-open="true"]')
      )
        return
      if (event.key === "Escape" && !dragActive && !event.defaultPrevented) {
        event.preventDefault()
        close()
      }
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [dragActive, suspended, close])

  return createPortal(
    <section
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-expanded-collection={collection.id}
      {...cardFrameAttributes(frame)}
      data-folder-shadow={folder ? frame?.shadow : undefined}
      data-card-shadow={folder ? undefined : frame?.shadow}
      data-detail-scale={bounds.detailScale}
      className={`collection-expansion fixed isolate z-[60] origin-top-left overflow-hidden rounded-(--ui-radius-tile) border outline-none ${frame ? "" : "shadow-xl"} ${border ? "border-transparent" : "border-ui-border-tile"} ${backgroundType === "solid" ? "bg-card" : "bg-transparent"}`}
      style={
        border ? undefined : { borderWidth: "var(--ui-tile-border-width)" }
      }
    >
      {border}
      <ComponentBackground
        coupledMaterial={material}
        appearanceId={collection.id}
        color={collection.color}
        animated={
          !suspended && backgroundAnimated && !!collection.dynamicEffect
        }
      />
      <div
        data-expansion-content
        className="relative z-10 flex h-full min-h-0 [scrollbar-width:none] flex-col gap-4 overflow-y-auto p-5 [&::-webkit-scrollbar]:hidden"
      >
        <header
          data-collection-header
          className="-mx-1 -mt-2 flex h-8 shrink-0 items-center justify-between gap-3"
        >
          <h2
            id={titleId}
            data-collection-title
            className="min-w-0 truncate text-base leading-6 font-medium"
          >
            {collection.name}
          </h2>
          <div
            data-collection-actions
            className="flex h-8 shrink-0 items-center gap-1"
          >
            {headerActions}
            <Button
              variant="ghost"
              size="icon"
              aria-label={closeLabel}
              className="text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
              onClick={close}
            >
              <CloseIcon />
            </Button>
          </div>
        </header>
        {children}
      </div>
    </section>,
    document.body
  )
}
