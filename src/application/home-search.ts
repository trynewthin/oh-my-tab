import { buildSearchUrl } from "@/lib/search/search-engines"
import { canSelectBrowserSearch, extensionApi } from "@/application/privacy"
import { usePrivacyStore } from "@/stores/privacy-store"
import { useSearchEngineStore } from "@/stores/search-engine-store"
import { toast } from "@/stores/toast-store"

export function selectSearchEngine(id: string) {
  usePrivacyStore.getState().setBrowserSearch(false)
  useSearchEngineStore.getState().selectEngine(id)
}

export function selectBrowserSearch() {
  if (canSelectBrowserSearch())
    usePrivacyStore.getState().setBrowserSearch(true)
}

export function runHomeSearch(query: string, t: (key: string) => string) {
  const { engines, selectedId, openInNewTab } = useSearchEngineStore.getState()
  if (usePrivacyStore.getState().browserSearch && canSelectBrowserSearch()) {
    const api = extensionApi()
    if (api?.search)
      void api.search
        .query({
          text: query,
          disposition: openInNewTab ? "NEW_TAB" : "CURRENT_TAB",
        })
        .catch(() => toast(t("shell.home.searchFailed"), "error"))
    else toast(t("shell.home.previewBrowserDefault"))
    return
  }
  const engine = engines.find((item) => item.id === selectedId)
  if (!engine) return
  const url = buildSearchUrl(engine.url, query)
  if (!url) return
  if (openInNewTab) window.open(url, "_blank", "noopener,noreferrer")
  else window.location.assign(url)
}
