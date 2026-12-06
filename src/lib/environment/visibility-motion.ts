export const isDocumentHidden = () => document.visibilityState === "hidden"

export const reducedMotionQuery = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)")

export const prefersReducedMotion = () => reducedMotionQuery().matches

export function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener)
  return () => document.removeEventListener("visibilitychange", listener)
}

export function subscribeReducedMotion(
  listener: () => void,
  motion = reducedMotionQuery()
) {
  motion.addEventListener("change", listener)
  return () => motion.removeEventListener("change", listener)
}

export function subscribeVisibilityMotion(
  listener: () => void,
  motion = reducedMotionQuery()
) {
  const stopMotion = subscribeReducedMotion(listener, motion)
  const stopVisibility = subscribeVisibility(listener)
  return () => {
    stopMotion()
    stopVisibility()
  }
}
