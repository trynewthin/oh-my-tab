import {
  getCachedFavicon,
  readStoredFavicon,
  subscribeFavicon,
} from "@/application/favicon-cache"
import { readIconSample } from "@/lib/appearance/icon-sampling"

export type BookmarkIcon = { src: string | null; color?: string }
export type IconSource = "preview" | "cache"

export function watchBookmarkIcon(
  key: string | null,
  icon: string | undefined,
  source: IconSource,
  publish: (result: BookmarkIcon) => void
) {
  const read = source === "preview" ? getCachedFavicon : readStoredFavicon
  let request = 0
  const load = async () => {
    const current = ++request
    const src = icon ?? (key ? await read(key) : null)
    if (current !== request) return
    const analysis = src ? await readIconSample(src) : null
    if (current === request) publish({ src, color: analysis?.color })
  }
  let unsubscribe: (() => void) | undefined
  function start() {
    if (!icon && key)
      unsubscribe = subscribeFavicon((changed) => {
        if (changed === key) void load()
      })
    void load()
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  if (!icon && key && source === "preview") timer = setTimeout(start, 350)
  else if (icon || key) start()
  return () => {
    request++
    clearTimeout(timer)
    unsubscribe?.()
  }
}
