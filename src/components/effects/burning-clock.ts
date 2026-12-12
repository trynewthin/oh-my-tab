import {
  isDocumentHidden,
  reducedMotionQuery,
  subscribeVisibilityMotion,
} from "@/lib/visibility-motion"

export type BurningFrameScope = "home" | "settings" | "preview"

export function resolveBurningFrameScope(element?: Element): BurningFrameScope {
  return element?.closest('[data-surface="home"]') ? "home" : "settings"
}

type FrameListener = (time: number | undefined) => void
type FrameSubscription = {
  paint: FrameListener
  prepare?: () => void
  smooth: boolean
  scope: BurningFrameScope
}
const listeners = new Set<FrameSubscription>()
let homePaused = false
let motion: MediaQueryList | null = null
let stopEnvironment: (() => void) | undefined
let lastActivity = 0
const activityEvents = [
  "pointermove",
  "pointerdown",
  "keydown",
  "wheel",
] as const
function recordActivity() {
  lastActivity = performance.now()
}
function frameDelay() {
  return performance.now() - lastActivity < 1500 ? 1000 / 30 : 1000 / 8
}
let timer: ReturnType<typeof setTimeout> | undefined
let animationFrame: number | undefined
let nextTickAt: number | undefined
let regularTime: number | undefined

function cancelFrame() {
  clearTimeout(timer)
  timer = undefined
  if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
  animationFrame = undefined
}
function canAnimate(listener: FrameSubscription) {
  return !homePaused || listener.scope !== "home"
}
function scheduleFrame() {
  if (isDocumentHidden() || motion?.matches) return
  let mode: "smooth" | "regular" | "idle" = "idle"
  for (const listener of listeners) {
    if (!canAnimate(listener)) continue
    if (listener.smooth) {
      mode = "smooth"
      break
    }
    mode = "regular"
  }
  if (
    (mode === "smooth" && animationFrame !== undefined) ||
    (mode === "regular" && timer !== undefined)
  )
    return
  cancelFrame()
  if (mode === "idle") {
    nextTickAt = regularTime = undefined
    return
  }
  const now = performance.now()
  const interval = frameDelay()
  // Keep the deadline across paints. Drop missed frames after a long stall.
  if (nextTickAt === undefined || nextTickAt < now - interval)
    nextTickAt = now + interval
  if (mode === "smooth") animationFrame = requestAnimationFrame(tick)
  else timer = setTimeout(tick, Math.max(4, nextTickAt - now))
}
function paintFrame(time: number | undefined, regular = true) {
  const active = [...listeners].filter(
    (listener) => canAnimate(listener) && (regular || listener.smooth)
  )
  active.forEach((listener) => listener.prepare?.())
  active.forEach((listener) => {
    if (!listeners.has(listener)) return
    listener.paint(time)
  })
}
function tick() {
  const scheduled = timer !== undefined
  timer = undefined
  animationFrame = undefined
  if (!listeners.size || isDocumentHidden() || motion?.matches) return
  const now = performance.now()
  const interval = frameDelay()
  const regular =
    scheduled || nextTickAt === undefined || now >= nextTickAt - 0.5
  if (regular) {
    regularTime = now / 1000
    const deadline = nextTickAt ?? now
    nextTickAt = (now - deadline >= interval ? now : deadline) + interval
  }
  paintFrame(now / 1000, regular)
  scheduleFrame()
}
function updateMotion() {
  cancelFrame()
  nextTickAt = regularTime = undefined
  if (isDocumentHidden()) return
  if (motion?.matches) paintFrame(undefined)
  else tick()
}

export function setHomeBurningFramesPaused(paused: boolean) {
  if (paused === homePaused) return
  homePaused = paused
  if (!listeners.size) return
  if (!paused && motion?.matches && !isDocumentHidden()) paintFrame(undefined)
  scheduleFrame()
}

export function subscribeBurningFrame(
  paint: FrameListener,
  prepare?: () => void,
  options: {
    smooth?: boolean
    element?: Element
    scope?: BurningFrameScope
  } = {}
) {
  if (!listeners.size) {
    recordActivity()
    activityEvents.forEach((event) =>
      window.addEventListener(event, recordActivity, { passive: true })
    )
    motion = reducedMotionQuery()
    stopEnvironment = subscribeVisibilityMotion(updateMotion, motion)
  }
  const listener: FrameSubscription = {
    paint,
    prepare,
    smooth: options.smooth ?? false,
    scope: options.scope ?? resolveBurningFrameScope(options.element),
  }
  listeners.add(listener)
  prepare?.()
  paint(
    motion?.matches || !canAnimate(listener)
      ? undefined
      : listener.smooth
        ? performance.now() / 1000
        : (regularTime ??= performance.now() / 1000)
  )
  scheduleFrame()
  return () => {
    if (!listeners.delete(listener)) return
    if (!listeners.size) {
      activityEvents.forEach((event) =>
        window.removeEventListener(event, recordActivity)
      )
      cancelFrame()
      nextTickAt = regularTime = undefined
      stopEnvironment?.()
      stopEnvironment = undefined
      motion = null
    } else scheduleFrame()
  }
}
