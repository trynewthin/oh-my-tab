import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  runHomeSearch,
  selectBrowserSearch,
  selectSearchEngine,
} from "@/application/home-search"
import {
  applyNetworkChoices,
  networkAllowed,
  NETWORK_ORIGINS,
  requestWidgetOrigin,
  setNetworkFeature,
  supportsBrowserSearch,
} from "@/application/privacy"
import { flushStorage } from "@/lib/storage"
import { usePrivacyStore } from "@/stores/privacy-store"
import { useSearchEngineStore } from "@/stores/search-engine-store"

const permissions = {
  request: vi.fn().mockResolvedValue(true),
  remove: vi.fn().mockResolvedValue(true),
  contains: vi.fn().mockResolvedValue(true),
}
const query = vi.fn().mockResolvedValue(undefined)

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal("chrome", { permissions, search: { query } })
  usePrivacyStore.setState({
    suggestions: false,
    icons: false,
    browserSearch: true,
  })
})

afterEach(async () => {
  await flushStorage()
  vi.unstubAllGlobals()
})

describe("privacy application", () => {
  it("requires both consent and a current permission, and revokes permission on disable", async () => {
    expect(await networkAllowed("icons")).toBe(false)
    expect(permissions.contains).not.toHaveBeenCalled()
    permissions.request.mockResolvedValueOnce(false)
    expect(await setNetworkFeature("icons", true)).toBe(false)
    expect(usePrivacyStore.getState().icons).toBe(false)
    expect(await setNetworkFeature("icons", true)).toBe(true)
    expect(permissions.request).toHaveBeenLastCalledWith({
      origins: NETWORK_ORIGINS.icons,
    })
    permissions.contains.mockResolvedValueOnce(false)
    expect(await networkAllowed("icons")).toBe(false)
    expect(await networkAllowed("icons")).toBe(true)
    expect(await setNetworkFeature("icons", false)).toBe(true)
    expect(permissions.remove).toHaveBeenCalledWith({
      origins: NETWORK_ORIGINS.icons,
    })
    expect(usePrivacyStore.getState().icons).toBe(false)
  })

  it("combines permission requests and clears denied choices", async () => {
    const origins = [...NETWORK_ORIGINS.suggestions, ...NETWORK_ORIGINS.icons]
    expect(await applyNetworkChoices({ suggestions: true, icons: true })).toBe(
      true
    )
    expect(permissions.request).toHaveBeenCalledExactlyOnceWith({ origins })
    expect(usePrivacyStore.getState()).toMatchObject({
      suggestions: true,
      icons: true,
    })
    permissions.request.mockResolvedValueOnce(false)
    expect(await applyNetworkChoices({ suggestions: true, icons: false })).toBe(
      false
    )
    expect(usePrivacyStore.getState()).toMatchObject({
      suggestions: false,
      icons: false,
    })
    expect(permissions.remove).toHaveBeenCalledExactlyOnceWith({ origins })
  })

  it("requests a widget permission only for an exact HTTPS origin", async () => {
    expect(await requestWidgetOrigin("http://example.com")).toBe(false)
    expect(await requestWidgetOrigin("https://example.com/path")).toBe(false)
    expect(permissions.request).not.toHaveBeenCalled()
    expect(await requestWidgetOrigin("https://example.com")).toBe(true)
    expect(permissions.request).toHaveBeenCalledExactlyOnceWith({
      origins: ["https://example.com/*"],
    })
  })

  it("executes browser search and switches to a selected preset through the application", async () => {
    await useSearchEngineStore.projection.rehydrate()
    expect(supportsBrowserSearch()).toBe(true)
    runHomeSearch("test query", (key) => key)
    expect(query).toHaveBeenCalledWith({
      text: "test query",
      disposition: "NEW_TAB",
    })
    selectSearchEngine("bing")
    expect(usePrivacyStore.getState().browserSearch).toBe(false)
    expect(useSearchEngineStore.getState().selectedId).toBe("bing")
    selectBrowserSearch()
    expect(usePrivacyStore.getState().browserSearch).toBe(true)
    expect(useSearchEngineStore.getState().selectedId).toBe("bing")
  })
})
