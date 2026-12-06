import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import { useDndContext } from "@dnd-kit/core"
import { mountCollectionFlip } from "./flip-animator"
import { Button } from "@/components/ui/button"
import CloseIcon from "@/components/ui/close-icon"
import ComponentBackground from "../shared/component-background"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import FolderBorder from "../folder-border"

export type ExpandedCollection = {
  id: string
  name: string
  color: string
  dynamicEffect?: boolean
}

export default function CollectionExpansion({
  collection,
  closeLabel,
  onClose,
  suspended = false,
  backgroundAnimated = true,
  headerActions,
  radius,
  folderBorder = false,
  children,
}: {
  collection: ExpandedCollection
  closeLabel: string
  onClose: () => void
  suspended?: boolean
  backgroundAnimated?: boolean
  headerActions?: ReactNode
  radius?: number
  folderBorder?: boolean
  children: ReactNode
}) {
  const backgroundType = useHomeSettingsStore((state) => state.backgroundType)
  const { active } = useDndContext()
  const panelRef = useRef<HTMLElement | null>(null)
  const animation = useRef<ReturnType<typeof mountCollectionFlip> | null>(null)
  const closeRef = useRef(onClose)
  const titleId = useId()

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const animator = mountCollectionFlip(panel, collection.id)
    animation.current = animator
    return () => {
      animation.current = null
      animator.dispose()
    }
  }, [collection.id])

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
        !active &&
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
      if (event.key === "Escape" && !active && !event.defaultPrevented) {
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
  }, [active, suspended, close])

  return createPortal(
    <section
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-expanded-collection={collection.id}
      className={`collection-expansion fixed isolate z-[60] overflow-hidden rounded-2xl border shadow-xl outline-none ${folderBorder ? "border-transparent" : ""} ${backgroundType === "solid" ? "bg-card" : "bg-transparent"}`}
      style={{ borderRadius: radius }}
    >
      {folderBorder && <FolderBorder />}
      <ComponentBackground
        appearanceId={collection.id}
        color={collection.color}
        animated={backgroundAnimated && !!collection.dynamicEffect}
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
