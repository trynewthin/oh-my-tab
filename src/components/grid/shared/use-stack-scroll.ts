import { setStackRowHidden } from "@/components/effects/stack-visibility"
import { useLayoutEffect, type RefObject } from "react"
import gsap from "gsap"

function smoothstep(progress: number) {
  return progress * progress * (3 - 2 * progress)
}

export function useStackScroll(
  viewportRef: RefObject<HTMLDivElement | null>,
  {
    enabled = true,
    revision,
    singleRow = false,
    topBleed = 0,
    topInset = 0,
    rowHeight = 44,
    rowStep = 52,
    innerColumns = 1,
  }: {
    enabled?: boolean
    revision: unknown
    singleRow?: boolean
    topBleed?: number
    topInset?: number
    rowHeight?: number
    rowStep?: number
    innerColumns?: number
  }
) {
  useLayoutEffect(() => {
    if (!enabled) return
    const viewport = viewportRef.current
    if (!viewport) return
    const rows = Array.from(
      viewport.querySelectorAll<HTMLElement>("[data-stack-row]")
    )
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let animationFrame = 0
    let wheelTarget = viewport.scrollTop
    let bottomBleed = 0

    function metrics() {
      if (!viewport) {
        return {
          availableHeight: rowHeight,
          height: rowHeight,
          lines: 0,
          visibleLines: 1,
          maxScroll: 0,
        }
      }
      const availableHeight = singleRow
        ? rowHeight
        : Math.max(rowHeight, viewport.clientHeight - topBleed - bottomBleed)
      const height = singleRow
        ? rowHeight
        : Math.max(rowHeight, availableHeight - 2 * topInset)
      const lines = Math.ceil(rows.length / innerColumns)
      const visibleLines = Math.max(
        1,
        Math.floor((height - rowHeight) / rowStep + 1e-6) + 1
      )
      const maxScroll = Math.max(0, (lines - visibleLines) * rowStep)
      return { availableHeight, height, lines, visibleLines, maxScroll }
    }

    function draw() {
      if (!viewport) return
      const { height, maxScroll } = metrics()
      const compact = maxScroll <= 0
      const scrollTop = Math.max(0, Math.min(viewport.scrollTop, maxScroll))
      const startProgress = compact
        ? 0
        : Math.min(1, scrollTop / Math.max(rowStep, 1))
      const endProgress = compact
        ? 0
        : Math.min(1, Math.max(0, maxScroll - scrollTop) / Math.max(rowStep, 1))
      const startFolding = smoothstep(startProgress)
      const folding = smoothstep(Math.min(startProgress, endProgress))
      const atEnd = maxScroll > 0 && scrollTop >= maxScroll - 0.5
      const focusLine = Math.max(0, height - 64)
      const spread = Math.max(12, height - rowHeight - focusLine)
      rows.forEach((row, index) => {
        const line = Math.floor(index / innerColumns)
        const position = line * rowStep - scrollTop
        const depth = Math.max(0, (position - focusLine) / rowStep)
        const projected =
          position <= focusLine
            ? position
            : focusLine + spread * (1 - Math.exp(-depth * 0.75))
        const scale = motion.matches
          ? 1
          : 1 - Math.min(0.22, depth * 0.07) * folding
        const bottomLimit = Math.max(0, height - rowHeight * scale)
        const stackedPosition = Math.min(
          position + (projected - position) * folding,
          bottomLimit
        )
        const boundedPosition = compact || atEnd ? position : stackedPosition
        const initiallyBelow = line * rowStep + rowHeight > height + 0.5
        const reveal = initiallyBelow ? startFolding : 1
        const opacity =
          (boundedPosition < 0
            ? Math.max(0, 1 + boundedPosition / rowHeight)
            : Math.max(0, 1 - (folding * Math.max(0, depth - 2)) / 3)) * reveal
        const hidden = motion.matches
          ? boundedPosition + rowHeight <= 0.5 ||
            boundedPosition >= height - 0.5
          : opacity <= 0.02
        setStackRowHidden(row, hidden)
        gsap.set(row, {
          y: motion.matches ? 0 : boundedPosition - position,
          scale,
          autoAlpha: hidden
            ? 0
            : motion.matches || boundedPosition >= 0
              ? 1
              : opacity,
          "--stack-shade":
            motion.matches || boundedPosition < 0 || compact || atEnd
              ? 0
              : 1 - opacity,
          zIndex: rows.length - index,
          transformOrigin: "center top",
        })
      })
    }
    function scheduleDraw() {
      cancelAnimationFrame(animationFrame)
      animationFrame = requestAnimationFrame(draw)
    }
    function resize() {
      if (!viewport) return
      bottomBleed =
        Number.parseFloat(getComputedStyle(viewport).paddingBottom) || 0
      const { availableHeight, lines, maxScroll } = metrics()
      const contentHeight = lines > 0 ? (lines - 1) * rowStep + rowHeight : 0
      const bottomPad =
        maxScroll > 0
          ? Math.ceil(
              Math.max(
                topInset,
                maxScroll + availableHeight - topInset - contentHeight
              )
            )
          : 0
      viewport.style.setProperty("--stack-bottom", `${bottomPad}px`)
      if (viewport.scrollTop > maxScroll) viewport.scrollTop = maxScroll
      wheelTarget = viewport.scrollTop
      draw()
    }
    function wheel(event: WheelEvent) {
      if (
        !viewport ||
        event.ctrlKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return
      const { maxScroll: max } = metrics()
      if (max <= 0) return
      event.preventDefault()
      event.stopPropagation()
      if (!gsap.isTweening(viewport)) wheelTarget = viewport.scrollTop
      const delta =
        event.deltaY *
        (event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? viewport.clientHeight
            : 1)
      wheelTarget = Math.max(0, Math.min(max, wheelTarget + delta))
      gsap.to(viewport, {
        scrollTop: wheelTarget,
        duration: motion.matches ? 0 : 0.24,
        ease: "power2.out",
        overwrite: true,
        onUpdate: draw,
      })
    }
    function stopWheel() {
      if (!viewport) return
      gsap.killTweensOf(viewport)
      wheelTarget = viewport.scrollTop
    }
    const observer = new ResizeObserver(resize)
    observer.observe(viewport)
    viewport.addEventListener("scroll", scheduleDraw, { passive: true })
    viewport.addEventListener("wheel", wheel, { passive: false })
    viewport.addEventListener("touchstart", stopWheel, { passive: true })
    viewport.addEventListener("mousedown", stopWheel)
    motion.addEventListener("change", draw)
    resize()
    return () => {
      cancelAnimationFrame(animationFrame)
      observer.disconnect()
      viewport.removeEventListener("scroll", scheduleDraw)
      viewport.removeEventListener("wheel", wheel)
      viewport.removeEventListener("touchstart", stopWheel)
      viewport.removeEventListener("mousedown", stopWheel)
      motion.removeEventListener("change", draw)
      gsap.killTweensOf(viewport)
      rows.forEach((row) => {
        gsap.killTweensOf(row)
        gsap.set(row, {
          clearProps: "transform,transformOrigin,opacity,visibility,zIndex",
        })
        row.style.removeProperty("--stack-shade")
        setStackRowHidden(row, false)
      })
    }
  }, [
    viewportRef,
    enabled,
    revision,
    singleRow,
    topBleed,
    topInset,
    rowStep,
    rowHeight,
    innerColumns,
  ])
}
