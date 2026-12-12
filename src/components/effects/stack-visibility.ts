import { subscribeBurningFrame, type BurningFrameScope } from "./burning-clock"

const visibilityEvent = "stack-row-visibility"

export function setStackRowHidden(row: HTMLElement, hidden: boolean) {
  if (row.inert === hidden) return
  row.inert = hidden
  row.dispatchEvent(new Event(visibilityEvent))
}

// Stack transforms can leave a fully transparent row inside the intersection
// margin. Keep its observer alive, but release the clock until it is shown.
export function subscribeVisibleEffectFrame(
  element: Element,
  paint: (time?: number) => void,
  options: { scope?: BurningFrameScope; smooth?: boolean }
) {
  const row = element.closest<HTMLElement>("[data-stack-row]")
  let stop: (() => void) | undefined
  function update() {
    if (row?.inert) {
      stop?.()
      stop = undefined
    } else {
      stop ??= subscribeBurningFrame(paint, undefined, { ...options, element })
    }
  }
  row?.addEventListener(visibilityEvent, update)
  update()
  return () => {
    row?.removeEventListener(visibilityEvent, update)
    stop?.()
  }
}
