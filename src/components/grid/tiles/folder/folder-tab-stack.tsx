import { useCardFrameAttributes } from "@/components/grid/shared/use-card-frame"
import { GRID_UNITS_PER_COLUMN } from "@/lib/grid/registry"
import { gridTrackWidth, GRID_GAP } from "@/lib/grid/grid-layout"
import type { HomeMaterial } from "@/lib/material/registry"
import { useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import { useStackScroll } from "@/components/grid/shared/use-stack-scroll"
import type { ComponentType } from "react"
import { FOLDER_GAP_ID } from "@/components/grid/shared/collection-gaps"
import type { FolderTabRendererProps } from "./folder-tab-row"
import FolderTabRow from "./folder-tab-row"
import type { FolderItem, TabEntry } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useTranslation } from "react-i18next"
import { TEXTURE_STEP } from "@/components/effects/texture-grid"

const COLUMN_STEP = gridTrackWidth(GRID_UNITS_PER_COLUMN) + GRID_GAP
const ROW_GAP = 8
const MIN_ROW_GAP = 4
const COMPACT_ROW_HEIGHT = 46
const PREVIEW_ROW_HEIGHT = 55

function snapRowHeight(height: number, method: "nearest" | "down") {
  const cells =
    method === "nearest"
      ? Math.round((height - 1) / TEXTURE_STEP)
      : Math.floor((height - 1) / TEXTURE_STEP)
  return Math.max(10, cells * TEXTURE_STEP + 1)
}

function fixedRowLayout(availableHeight: number, visibleRows: number) {
  const idealHeight =
    (availableHeight - (visibleRows - 1) * ROW_GAP) / visibleRows
  const maximumHeight =
    (availableHeight - (visibleRows - 1) * MIN_ROW_GAP) / visibleRows
  let height = Math.min(
    PREVIEW_ROW_HEIGHT,
    snapRowHeight(idealHeight, "nearest")
  )
  if (height > maximumHeight) height = snapRowHeight(maximumHeight, "down")
  const gap = Math.min(
    ROW_GAP,
    Math.max(0, (availableHeight - visibleRows * height) / (visibleRows - 1))
  )
  const inset = Math.max(
    0,
    (availableHeight - visibleRows * height - (visibleRows - 1) * gap) / 2
  )
  return { height, gap, inset }
}

function chooseRowLayout(availableHeight: number) {
  const baseRows = Math.max(
    2,
    Math.floor(
      (availableHeight + MIN_ROW_GAP) / (PREVIEW_ROW_HEIGHT + MIN_ROW_GAP)
    )
  )
  const base = fixedRowLayout(availableHeight, baseRows)
  const next = fixedRowLayout(availableHeight, baseRows + 1)
  return (next.height === PREVIEW_ROW_HEIGHT ||
    base.inset > PREVIEW_ROW_HEIGHT / 3) &&
    next.inset < base.inset
    ? next
    : base
}

export default function FolderTabStack({
  folder,
  material,
  className = "",
  topBleed = 0,
  surface = "preview",
  DraggableTab,
  tabs,
}: {
  folder: FolderItem
  material: HomeMaterial
  className?: string
  topBleed?: number
  surface?: "preview" | "dialog"
  DraggableTab?: ComponentType<FolderTabRendererProps>
  tabs?: TabEntry[]
}) {
  const backgroundType = useHomeSettingsStore((state) => state.backgroundType)
  const appearance = useHomeSettingsStore((state) => state.tabAppearance)
  const { t } = useTranslation()
  const draggable = !!DraggableTab
  const glass = backgroundType !== "solid"
  const visibleTabs = tabs ?? folder.tabs
  const rowFrame = useCardFrameAttributes("small")
  const [innerColumns, setInnerColumns] = useState(1)
  const [rowHeight, setRowHeight] = useState(44)
  const [stackGap, setStackGap] = useState(8)
  const [stackInset, setStackInset] = useState(0)
  const rowStep = rowHeight + stackGap
  const viewportRef = useRef<HTMLDivElement>(null)
  const previousRows = useRef<Map<string, number>>(new Map())
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const rows = Array.from(
      viewport.querySelectorAll<HTMLElement>("[data-stack-row]")
    )
    const next = new Map(
      rows.map((row) => [row.dataset.tabId ?? "", row.offsetTop] as const)
    )
    const previous = previousRows.current
    previousRows.current = next
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    rows.forEach((row) => {
      const before = previous.get(row.dataset.tabId ?? "")
      const after = next.get(row.dataset.tabId ?? "")
      if (before === undefined || after === undefined) return
      const delta = before - after
      if (!delta) return
      gsap.fromTo(
        row,
        { y: delta },
        { y: 0, duration: 0.22, ease: "power2.out", overwrite: true }
      )
    })
  }, [visibleTabs])

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const update = () => {
      const style = getComputedStyle(viewport)
      const horizontalPadding =
        (Number.parseFloat(style.paddingLeft) || 0) +
        (Number.parseFloat(style.paddingRight) || 0)
      const verticalPadding =
        (Number.parseFloat(style.paddingTop) || 0) +
        (Number.parseFloat(style.paddingBottom) || 0)
      const contentWidth = Math.max(0, viewport.clientWidth - horizontalPadding)
      setInnerColumns(
        surface === "preview"
          ? Math.max(1, Math.round(contentWidth / COLUMN_STEP))
          : 1
      )
      const availableHeight = Math.max(
        0,
        viewport.clientHeight - verticalPadding
      )
      if (surface !== "preview") {
        setRowHeight(COMPACT_ROW_HEIGHT)
        setStackGap(ROW_GAP)
        setStackInset(0)
      } else if (folder.size === "small") {
        const height = snapRowHeight(
          Math.min(availableHeight, COMPACT_ROW_HEIGHT),
          "down"
        )
        setRowHeight(height)
        setStackGap(ROW_GAP)
        setStackInset(Math.max(0, (availableHeight - height) / 2))
      } else {
        const { height, gap, inset } = chooseRowLayout(availableHeight)
        setRowHeight(height)
        setStackGap(gap)
        setStackInset(inset)
      }
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [folder.size, surface, topBleed, visibleTabs.length])

  useStackScroll(viewportRef, {
    revision: visibleTabs,
    singleRow: surface === "preview" && folder.size === "small",
    topBleed,
    topInset: stackInset,
    rowStep,
    rowHeight,
    innerColumns,
  })

  return (
    <div
      ref={viewportRef}
      data-folder-surface={draggable ? surface : undefined}
      data-folder-id={draggable ? folder.id : undefined}
      data-folder-columns={draggable ? innerColumns : undefined}
      data-folder-row-height={draggable ? rowHeight : undefined}
      role="region"
      aria-label={t("grid.folder.tabsInside", { name: folder.name })}
      tabIndex={0}
      style={{ marginTop: -topBleed, paddingTop: topBleed }}
      className={`relative min-h-0 [scrollbar-width:none] overflow-x-hidden overflow-y-auto overscroll-contain outline-none [overflow-anchor:none] [&::-webkit-scrollbar]:hidden ${className}`}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        const amount =
          event.key === "ArrowDown"
            ? rowStep
            : event.key === "ArrowUp"
              ? -rowStep
              : 0
        if (!amount && event.key !== "Home" && event.key !== "End") return
        event.preventDefault()
        event.stopPropagation()
        const viewport = event.currentTarget
        const style = getComputedStyle(viewport)
        const verticalPadding =
          (Number.parseFloat(style.paddingTop) || 0) +
          (Number.parseFloat(style.paddingBottom) || 0)
        const visibleHeight = Math.max(
          rowHeight,
          viewport.clientHeight - verticalPadding - 2 * stackInset
        )
        const lines = Math.ceil(visibleTabs.length / innerColumns)
        const visibleLines = Math.max(
          1,
          Math.floor((visibleHeight - rowHeight) / rowStep + 1e-6) + 1
        )
        const maxScroll = Math.max(0, (lines - visibleLines) * rowStep)
        if (maxScroll <= 0) return
        const top =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? maxScroll
              : viewport.scrollTop + amount
        viewport.scrollTo({
          top,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        })
      }}
    >
      <div
        role="list"
        {...rowFrame}
        className="relative grid"
        style={{
          gridTemplateColumns: `repeat(${innerColumns}, minmax(0, 1fr))`,
          columnGap: ROW_GAP,
          rowGap: stackGap,
          marginTop: stackInset,
          paddingBottom: "var(--stack-bottom, 0px)",
        }}
      >
        {visibleTabs.map((tab, index) => (
          <div
            key={tab.id}
            data-stack-row
            data-tab-id={tab.id}
            role="listitem"
            className={`relative rounded-(--ui-radius-tile) after:pointer-events-none after:absolute after:inset-0 after:z-20 after:rounded-[inherit] after:opacity-[var(--stack-shade,0)] ${
              tab.id === FOLDER_GAP_ID ||
              appearance.backgroundMode !== "default"
                ? ""
                : glass
                  ? "after:bg-card/55"
                  : "after:bg-card"
            }`}
            style={{
              height: rowHeight,
            }}
          >
            {tab.id === FOLDER_GAP_ID ? null : DraggableTab ? (
              <DraggableTab
                tab={tab}
                material={material}
                color={folder.color}
                folderId={folder.id}
                index={index}
                rowPitch={rowStep}
                animated={!!folder.dynamicEffect}
                surface={surface}
              />
            ) : (
              <FolderTabRow
                tab={tab}
                material={material}
                color={folder.color}
                folderId={folder.id}
                index={index}
                rowPitch={rowStep}
                animated={!!folder.dynamicEffect}
                preview
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
