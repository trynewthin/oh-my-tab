import { useEffect, useState } from "react"
import { faviconKey } from "@/application/favicon-cache"
import {
  watchBookmarkIcon,
  type BookmarkIcon,
  type IconSource,
} from "@/application/bookmark-icon"

export function useBookmarkIcon(
  url: string,
  icon?: string,
  source: IconSource = "cache"
) {
  const key = !icon && url ? faviconKey(url) : null
  const [result, setResult] = useState<
    BookmarkIcon & { key: string | null; icon?: string }
  >()
  useEffect(
    () =>
      watchBookmarkIcon(key, icon, source, (sample) =>
        setResult({ ...sample, key, icon })
      ),
    [key, icon, source]
  )
  return result?.key === key && result.icon === icon ? result : undefined
}
