import gsap from "gsap"
import { prefersReducedMotion } from "@/lib/visibility-motion"

const EXPAND_DURATION = 0.42
const COLLAPSE_DURATION = 0.3
const HEADER_EXIT_DURATION = 0.12
const HEADER_ENTER_DURATION = 0.38
const HEADER_OFFSET_Y = 16

export function expandedBounds(vw: number, vh: number, scale: number) {
  const baseWidth = vw >= 1024 ? 800 : 560
  const baseHeight = 560
  const fit = Math.min((vw - 32) / baseWidth, (vh - 48) / baseHeight)
  const detailScale = Math.max(1, Math.min(scale, fit))
  const width = Math.min(baseWidth, vw - 32) * detailScale
  const height = Math.min(baseHeight, vh - 48) * detailScale
  return {
    detailScale,
    destination: {
      left: (vw - width) / 2,
      top: (vh - height) / 2,
      width,
      height,
    },
  }
}

export type ExpansionBounds = ReturnType<typeof expandedBounds>

type Frame = {
  left: number
  top: number
  width: number
  height: number
}

type CollectionFrame = Frame & {
  opacity: number
  shade: number
  zIndex: number
}

function frame(element: Element): Frame {
  return frameValues(element.getBoundingClientRect())
}

function frameValues(rect: Frame): Frame {
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  }
}

function projectFrame(value: Frame, from: Frame, to: Frame): Frame {
  const scaleX = to.width / from.width
  const scaleY = to.height / from.height
  return {
    left: to.left + (value.left - from.left) * scaleX,
    top: to.top + (value.top - from.top) * scaleY,
    width: value.width * scaleX,
    height: value.height * scaleY,
  }
}

function collectionFrames(source: HTMLElement | null) {
  return new Map(
    Array.from(
      source?.querySelectorAll<HTMLElement>("[data-stack-row]") ?? []
    ).map((row) => {
      const opacity = Number.parseFloat(row.style.opacity || "1")
      const shade = Number.parseFloat(
        row.style.getPropertyValue("--stack-shade") || "0"
      )
      const zIndex = Number.parseInt(row.style.zIndex || "0", 10)
      return [
        row.dataset.tabId,
        {
          ...frame(row),
          opacity: Number.isFinite(opacity) ? opacity : 1,
          shade: Number.isFinite(shade) ? shade : 0,
          zIndex: Number.isFinite(zIndex) ? zIndex : 0,
        },
      ] as const
    })
  )
}

function pinRows(rows: HTMLElement[], frames: CollectionFrame[]) {
  rows.forEach((row, index) => {
    const value = frames[index]
    gsap.set(row, {
      position: "fixed",
      autoRound: false,
      left: value.left,
      top: value.top,
      width: value.width,
      height: value.height,
      margin: 0,
      opacity: value.opacity,
      zIndex: value.zIndex,
      "--stack-shade": value.shade,
    })
  })
}

function clearRows(grid: HTMLElement, rows: HTMLElement[]) {
  gsap.set(rows, {
    clearProps:
      "position,left,top,width,height,margin,opacity,z-index,transform,transform-origin",
  })
  rows.forEach((row) => row.style.removeProperty("--stack-shade"))
  grid.style.removeProperty("min-height")
}

function resetClosingStyles(panel: HTMLElement) {
  const content = panel.querySelector<HTMLElement>("[data-expansion-content]")
  const grid = panel.querySelector<HTMLElement>(
    "[data-expanded-collection-grid]"
  )
  const rows = panel.querySelectorAll<HTMLElement>("[data-stack-row]")
  const header = panel.querySelector<HTMLElement>("[data-collection-header]")
  const title = panel.querySelector<HTMLElement>("[data-collection-title]")
  const actions = panel.querySelector<HTMLElement>("[data-collection-actions]")
  if (content) {
    gsap.killTweensOf(content)
    gsap.set(content, { clearProps: "padding,gap,overflow,opacity" })
  }
  if (grid) {
    delete grid.dataset.collapsing
    grid.style.removeProperty("grid-template-columns")
    grid.style.removeProperty("gap")
    grid.style.removeProperty("min-height")
  }
  gsap.killTweensOf(rows)
  gsap.set(rows, {
    clearProps:
      "position,left,top,width,height,margin,opacity,z-index,transform,transform-origin",
  })
  rows.forEach((row) => row.style.removeProperty("--stack-shade"))
  if (header) {
    gsap.killTweensOf(header)
    gsap.set(header, { clearProps: "opacity,transform" })
  }
  if (title) {
    gsap.killTweensOf(title)
    gsap.set(title, {
      clearProps:
        "font-size,line-height,opacity,transform,position,left,top,width,height,margin",
    })
  }
  if (actions) {
    gsap.killTweensOf(actions)
    gsap.set(actions, { clearProps: "opacity,transform" })
  }
}

export function mountCollectionFlip(
  panel: HTMLElement,
  collectionId: string,
  bounds: ExpansionBounds
) {
  let { detailScale } = bounds
  const { destination } = bounds
  // FLIP measurements and dnd-kit use viewport pixels. A transformed panel
  // establishes the containing block for pinned rows, including at scale(1).
  function panelFrame(value: Frame) {
    return {
      ...value,
      width: value.width / detailScale,
      height: value.height / detailScale,
    }
  }
  function localFrame<T extends Frame>(value: T, parent: Frame) {
    return {
      ...value,
      ...panelFrame(value),
      left: (value.left - parent.left) / detailScale - panel.clientLeft,
      top: (value.top - parent.top) / detailScale - panel.clientTop,
    }
  }
  function layout() {
    panel.style.transform = `scale(${detailScale})`
    gsap.set(panel, { ...panelFrame(bounds.destination), autoRound: false })
  }
  let closing = false
  let transition: gsap.core.Timeline | undefined
  let pendingFrame = 0
  resetClosingStyles(panel)
  const source =
    Array.from(
      document.querySelectorAll<HTMLElement>("[data-grid-item-id]")
    ).find((node) => node.dataset.gridItemId === collectionId) ?? null
  const sourceVisibility = source?.style.visibility ?? ""
  const sourceOpacity = source?.style.opacity ?? ""
  const sourcePointerEvents = source?.style.pointerEvents ?? ""
  const origin = source?.getBoundingClientRect()
  const previousFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
  const reduced = prefersReducedMotion()
  if (source) {
    source.style.visibility = "hidden"
    source.style.opacity = "0"
    source.style.pointerEvents = "none"
  }
  layout()
  const start = origin
    ? {
        left: origin.left,
        top: origin.top,
        width: origin.width,
        height: origin.height,
      }
    : destination
  gsap.set(panel, { opacity: 1 })
  const grid = panel.querySelector<HTMLElement>(
    "[data-expanded-collection-grid]"
  )
  const rows = Array.from(
    grid?.querySelectorAll<HTMLElement>("[data-stack-row]") ?? []
  )
  const destinationFrames = rows.map(frame)
  const sourceRows = collectionFrames(source)
  const startFrames = rows.map((row, index) => {
    const sourceFrame = sourceRows.get(row.dataset.tabId)
    return (
      sourceFrame ?? {
        ...projectFrame(destinationFrames[index], destination, start),
        opacity: 0,
        shade: 1,
        zIndex: rows.length - index,
      }
    )
  })
  if (grid && rows.length) {
    grid.style.minHeight = `${grid.getBoundingClientRect().height / detailScale}px`
    pinRows(
      rows,
      startFrames.map((value) => localFrame(value, start))
    )
  }
  const header = panel.querySelector<HTMLElement>("[data-collection-header]")
  const title = panel.querySelector<HTMLElement>("[data-collection-title]")
  const sourceTitle = source?.querySelector<HTMLElement>(
    "[data-collection-title]"
  )
  const expandedTitleStyle = title ? getComputedStyle(title) : null
  const expandedTitle = expandedTitleStyle
    ? {
        fontSize: expandedTitleStyle.fontSize,
        lineHeight: expandedTitleStyle.lineHeight,
      }
    : null
  const sourceTitleStyle = sourceTitle ? getComputedStyle(sourceTitle) : null
  if (title && sourceTitleStyle)
    gsap.set(title, {
      fontSize: sourceTitleStyle.fontSize,
      lineHeight: sourceTitleStyle.lineHeight,
    })
  gsap.set(panel, {
    ...panelFrame(start),
    autoRound: false,
    opacity: origin ? 1 : 0,
  })
  void panel.offsetWidth
  const play = () => {
    const timeline = gsap.timeline({
      onComplete: () => {
        if (grid) clearRows(grid, rows)
        if (!panel.contains(document.activeElement))
          panel.focus({ preventScroll: true })
      },
    })
    transition = timeline
    timeline.to(
      panel,
      {
        ...panelFrame(destination),
        autoRound: false,
        opacity: 1,
        duration: reduced ? 0 : EXPAND_DURATION,
        ease: "power3.inOut",
      },
      0
    )
    rows.forEach((row, index) => {
      timeline.to(
        row,
        {
          ...localFrame(destinationFrames[index], destination),
          autoRound: false,
          opacity: 1,
          "--stack-shade": 0,
          duration: reduced ? 0 : EXPAND_DURATION,
          ease: "power3.inOut",
        },
        0
      )
    })
    if (title && expandedTitle) {
      timeline.to(
        title,
        {
          fontSize: expandedTitle.fontSize,
          lineHeight: expandedTitle.lineHeight,
          duration: reduced ? 0 : EXPAND_DURATION,
          ease: "power3.inOut",
        },
        0
      )
    }
    if (header) {
      timeline.to(
        header,
        {
          y: -HEADER_OFFSET_Y,
          opacity: 0,
          duration: reduced ? 0 : HEADER_EXIT_DURATION,
          ease: "power2.in",
        },
        0
      )
      timeline.to(
        header,
        {
          y: 0,
          opacity: 1,
          duration: reduced ? 0 : HEADER_ENTER_DURATION,
          ease: "power2.out",
        },
        reduced ? 0 : EXPAND_DURATION
      )
    }
  }
  if (reduced) play()
  else pendingFrame = requestAnimationFrame(play)
  function resize(next: ExpansionBounds) {
    if (closing) return
    cancelAnimationFrame(pendingFrame)
    transition?.kill()
    resetClosingStyles(panel)
    bounds = next
    detailScale = next.detailScale
    layout()
  }
  function dispose() {
    cancelAnimationFrame(pendingFrame)
    transition?.kill()
    gsap.killTweensOf(panel)
    resetClosingStyles(panel)
    if (source) {
      source.style.visibility = sourceVisibility
      source.style.opacity = sourceOpacity
      source.style.pointerEvents = sourcePointerEvents
    }
    if (
      previousFocus?.isConnected &&
      (document.activeElement === document.body ||
        panel.contains(document.activeElement))
    )
      previousFocus.focus({ preventScroll: true })
  }

  function setSuspended(suspended: boolean) {
    gsap.set(panel, {
      opacity: suspended ? 0 : 1,
      pointerEvents: suspended ? "none" : "auto",
    })
    if (!source) return
    source.style.visibility = suspended ? sourceVisibility : "hidden"
    source.style.opacity = suspended ? sourceOpacity : "0"
    source.style.pointerEvents = suspended ? sourcePointerEvents : "none"
  }

  function close(onComplete: () => void) {
    if (closing) return
    closing = true
    cancelAnimationFrame(pendingFrame)
    transition?.kill()
    gsap.killTweensOf(panel)
    panel.style.pointerEvents = "none"
    const origin = source?.isConnected ? source.getBoundingClientRect() : null
    const grid = panel.querySelector<HTMLElement>(
      "[data-expanded-collection-grid]"
    )
    const header = panel.querySelector<HTMLElement>("[data-collection-header]")
    const title = panel.querySelector<HTMLElement>("[data-collection-title]")
    const sourceTitle = source?.querySelector<HTMLElement>(
      "[data-collection-title]"
    )
    const sourceTitleStyle = sourceTitle ? getComputedStyle(sourceTitle) : null
    const reduced = prefersReducedMotion()
    if (grid) grid.dataset.collapsing = "true"
    const rows = Array.from(
      grid?.querySelectorAll<HTMLElement>("[data-stack-row]") ?? []
    )
    const currentPanel = frame(panel)
    const targetPanel = origin
      ? {
          left: origin.left,
          top: origin.top,
          width: origin.width,
          height: origin.height,
        }
      : currentPanel
    const currentFrames = Array.from(collectionFrames(grid).values())
    const sourceRows = collectionFrames(source)
    const targetFrames = rows.map((row, index) => {
      const sourceFrame = sourceRows.get(row.dataset.tabId)
      return (
        sourceFrame ?? {
          ...projectFrame(currentFrames[index], currentPanel, targetPanel),
          opacity: 0,
          shade: 1,
          zIndex: rows.length - index,
        }
      )
    })
    if (grid && rows.length) {
      grid.style.minHeight = `${grid.getBoundingClientRect().height / detailScale}px`
      pinRows(
        rows,
        currentFrames.map((value) => localFrame(value, currentPanel))
      )
    }
    const targetTitle = sourceTitle
      ? localFrame(frame(sourceTitle), targetPanel)
      : null
    const currentTitle = title ? localFrame(frame(title), currentPanel) : null
    if (header) gsap.set(header, { clearProps: "transform" })
    if (title && currentTitle)
      gsap.set(title, { ...currentTitle, position: "fixed", margin: 0 })
    const actions = panel.querySelector<HTMLElement>(
      "[data-collection-actions]"
    )
    void panel.offsetWidth
    const play = () => {
      const timeline = gsap.timeline({
        onComplete: () => {
          if (source) {
            source.style.visibility = sourceVisibility
            source.style.opacity = sourceOpacity
            source.style.pointerEvents = sourcePointerEvents
          }
          onComplete()
        },
      })
      transition = timeline
      timeline.to(
        panel,
        {
          ...(origin ? panelFrame(targetPanel) : { opacity: 0 }),
          autoRound: false,
          duration: reduced ? 0 : COLLAPSE_DURATION,
          ease: "power3.inOut",
          overwrite: true,
        },
        0
      )
      rows.forEach((row, index) => {
        timeline.to(
          row,
          {
            ...localFrame(frameValues(targetFrames[index]), targetPanel),
            autoRound: false,
            opacity: targetFrames[index].opacity,
            zIndex: targetFrames[index].zIndex,
            "--stack-shade": targetFrames[index].shade,
            duration: reduced ? 0 : COLLAPSE_DURATION,
            ease: "power3.inOut",
          },
          0
        )
      })
      if (title && sourceTitleStyle)
        timeline.to(
          title,
          {
            ...targetTitle,
            fontSize: sourceTitleStyle.fontSize,
            lineHeight: sourceTitleStyle.lineHeight,
            duration: reduced ? 0 : COLLAPSE_DURATION,
            ease: "power3.inOut",
          },
          0
        )
      if (header)
        timeline.to(header, { opacity: 1, duration: reduced ? 0 : 0.1 }, 0)
      if (actions)
        timeline.to(
          actions,
          { opacity: 0, duration: reduced ? 0 : 0.08, ease: "power2.out" },
          0
        )
    }
    if (reduced) play()
    else pendingFrame = requestAnimationFrame(play)
  }

  return { close, setSuspended, resize, dispose }
}
