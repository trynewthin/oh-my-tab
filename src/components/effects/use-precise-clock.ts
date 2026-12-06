import {
  isDocumentHidden,
  reducedMotionQuery,
  subscribeVisibilityMotion,
} from "@/lib/environment/visibility-motion"
import { useSyncExternalStore } from "react"

let snapshot = Date.now()
let interval: ReturnType<typeof setInterval> | undefined
let motion: MediaQueryList | undefined
let stopEnvironment: (() => void) | undefined
const listeners = new Set<() => void>()
const getSnapshot = () => snapshot
const getServerSnapshot = () => 0
const noSubscribe = () => () => {}

function tick() {
  snapshot = Date.now()
  listeners.forEach((listener) => listener())
}

function synchronize() {
  clearInterval(interval)
  interval = undefined
  if (isDocumentHidden() || listeners.size === 0) return
  tick()
  interval = setInterval(tick, motion?.matches ? 1000 : 32)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    motion = reducedMotionQuery()
    stopEnvironment = subscribeVisibilityMotion(synchronize, motion)
    synchronize()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    clearInterval(interval)
    interval = undefined
    stopEnvironment?.()
    stopEnvironment = undefined
    motion = undefined
  }
}

/** Shared high-frequency display clock; inactive widgets use their coarse clock. */
export function usePreciseClock(active: boolean, wallTime: number) {
  const precise = useSyncExternalStore(
    active ? subscribe : noSubscribe,
    getSnapshot,
    getServerSnapshot
  )
  return active ? Math.max(wallTime, precise) : wallTime
}
