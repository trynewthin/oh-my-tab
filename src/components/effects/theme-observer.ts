const listeners = new Set<() => void>()
let observer: MutationObserver | undefined

export function subscribeThemeChange(refresh: () => void) {
  if (!observer) {
    observer = new MutationObserver(() =>
      listeners.forEach((notify) => notify())
    )
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    })
  }
  const notify = () => refresh()
  listeners.add(notify)
  return () => {
    if (!listeners.delete(notify) || listeners.size) return
    observer?.disconnect()
    observer = undefined
  }
}
