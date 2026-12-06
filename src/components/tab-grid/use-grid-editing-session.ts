import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type RefObject,
} from "react"
import { useGridSelectionStore } from "@/stores/grid-selection-store"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"
import { getComponentDefinition } from "@/lib/grid/registry"
import type { GridItem } from "@/lib/grid/types"

export function useGridEditingSession(
  savedItems: GridItem[],
  preview: boolean,
  gridRef: RefObject<HTMLDivElement | null>
) {
  const selecting = useGridSelectionStore((state) => state.active) && !preview
  const overlayActive = useSystemOverlayStore((state) => state.active)
  const [editSession, setEditSession] = useState<{
    id: string
    viewport: HTMLElement | null
    top: number
    left: number
  } | null>(null)
  const editingItemId = editSession?.id
  const [addingToDockId, setAddingToDockId] = useState<string | null>(null)
  const [slotRemoval, setSlotRemoval] = useState<{
    slotId: string
    controlId: string
    anchor: HTMLElement
  } | null>(null)
  const openSlotRemoval = useCallback(
    (controlId: string, anchor: HTMLElement) => {
      if (editingItemId)
        setSlotRemoval({ slotId: editingItemId, controlId, anchor })
    },
    [editingItemId]
  )
  const openDockDialog = useCallback(() => {
    setSlotRemoval(null)
    if (editingItemId) setAddingToDockId(editingItemId)
  }, [editingItemId])
  const [editorAnchor, setEditorAnchor] = useState<HTMLElement | null>(null)
  const [resizePreview, setResizePreview] = useState<{
    id: string
    size: GridItem["size"]
  } | null>(null)
  const editedItem =
    !preview && !selecting && !overlayActive
      ? savedItems.find((item) => item.id === editingItemId)
      : undefined
  const removingControl =
    editedItem?.kind === "button-slot" && editedItem.id === slotRemoval?.slotId
      ? editedItem.controls.find(
          (control) => control.id === slotRemoval.controlId
        )
      : undefined
  const items =
    editedItem && resizePreview
      ? savedItems.map((item) =>
          item.id === resizePreview.id
            ? ({ ...item, size: resizePreview.size } as GridItem)
            : item
        )
      : savedItems
  const [folderId, setFolderId] = useState<string | null>(null)
  const editItem = useCallback(
    (item: GridItem) => {
      const viewport =
        gridRef.current?.closest<HTMLElement>("[data-grid-scroll]") ?? null
      setEditSession({
        id: item.id,
        viewport,
        top: viewport?.scrollTop ?? 0,
        left: viewport?.scrollLeft ?? 0,
      })
      setAddingToDockId(null)
      setSlotRemoval(null)
      setFolderId(null)
    },
    [gridRef]
  )
  const openItem = useCallback(
    (item: GridItem) => {
      const action = getComponentDefinition(item.kind).openAction
      if (action === "edit") editItem(item)
      if (action === "expand") setFolderId(item.id)
    },
    [editItem]
  )
  useLayoutEffect(() => {
    // 进入编辑时在绘制前还原滚动位置，之后允许自由滚动。
    if (editSession?.viewport?.isConnected) {
      editSession.viewport.scrollTo({
        top: editSession.top,
        left: editSession.left,
        behavior: "instant",
      })
    }
  }, [editSession])
  const closeEditSession = useCallback(() => {
    setEditSession(null)
    setAddingToDockId(null)
    setSlotRemoval(null)
    setResizePreview(null)
  }, [])
  useEffect(() => {
    const unsubscribeSelection = useGridSelectionStore.subscribe((state) => {
      if (state.active) closeEditSession()
    })
    const unsubscribeOverlay = useSystemOverlayStore.subscribe((state) => {
      if (state.active) closeEditSession()
    })
    return () => {
      unsubscribeSelection()
      unsubscribeOverlay()
    }
  }, [closeEditSession])

  const closeFolder = useCallback(() => setFolderId(null), [])
  const closeDockDialog = () => setAddingToDockId(null)
  const closeSlotRemoval = () => setSlotRemoval(null)
  const previewResize = (id: string, size: GridItem["size"] | null) =>
    setResizePreview(size === null ? null : { id, size })

  return {
    selecting,
    editedItem,
    items,
    folderId,
    closeFolder,
    openItem,
    editItem,
    editorAnchor,
    setEditorAnchor,
    addingToDockId,
    closeDockDialog,
    openDockDialog,
    slotRemoval,
    removingControl,
    openSlotRemoval,
    closeSlotRemoval,
    resizePreview,
    previewResize,
    closeEditSession,
  }
}
