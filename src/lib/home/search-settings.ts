import { z } from "zod"
import {
  defaultSearchShortcuts,
  sanitizeSearchShortcuts,
  validSearchShortcuts,
  type SearchShortcutConfig,
} from "@/lib/search-shortcuts"

export {
  appendSearchShortcut,
  moveSearchShortcut,
  removeSearchShortcut,
  setSearchShortcutBoundary,
} from "@/lib/search-shortcuts"

export const searchFields = {
  searchBoxStyle: z.enum(["full", "minimal"]),
  searchShortcuts: z.custom<SearchShortcutConfig>(validSearchShortcuts),
}

export type SearchBoxStyle = z.infer<typeof searchFields.searchBoxStyle>

export function sanitizeSearchSettings(
  saved: Partial<Record<keyof typeof searchFields, unknown>> | null
) {
  const searchBoxStyle: SearchBoxStyle =
    saved?.searchBoxStyle === "minimal" ? "minimal" : "full"
  return {
    searchBoxStyle,
    searchShortcuts:
      saved?.searchShortcuts === undefined
        ? defaultSearchShortcuts()
        : sanitizeSearchShortcuts(saved.searchShortcuts),
  }
}
