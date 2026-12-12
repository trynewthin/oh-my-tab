import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { watchBookmarkIcon } from "@/application/bookmark-icon"
import {
  getCachedFavicon,
  readStoredFavicon,
  subscribeFavicon,
} from "@/application/favicon-cache"
import { readIconSample } from "@/lib/appearance/icon-sampling"

vi.mock("@/application/favicon-cache", () => ({
  getCachedFavicon: vi.fn(),
  readStoredFavicon: vi.fn(),
  subscribeFavicon: vi.fn(() => vi.fn()),
}))
vi.mock("@/lib/appearance/icon-sampling", () => ({ readIconSample: vi.fn() }))
const key = "https://brand.test/favicon.ico"
const publish = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  vi.mocked(getCachedFavicon).mockResolvedValue("blob:icon")
  vi.mocked(readIconSample).mockResolvedValue({
    color: "#dd6051",
    edgeLuminance: 0.21,
  })
})
afterEach(() => {
  vi.useRealTimers()
})

test("preview starts one request after 350 ms and none for invalid or abandoned inputs", async () => {
  const stop = watchBookmarkIcon(key, undefined, "preview", publish)
  await vi.advanceTimersByTimeAsync(349)
  stop()
  watchBookmarkIcon(null, undefined, "preview", publish)()
  await vi.advanceTimersByTimeAsync(400)
  expect(getCachedFavicon).not.toHaveBeenCalled()
  const close = watchBookmarkIcon(key, undefined, "preview", publish)
  await vi.advanceTimersByTimeAsync(350)
  expect(getCachedFavicon).toHaveBeenCalledExactlyOnceWith(key)
  expect(publish).toHaveBeenCalledExactlyOnceWith({
    src: "blob:icon",
    color: "#dd6051",
  })
  close()
})

test("a refresh supersedes a pending request and closing drops late samples", async () => {
  let resolve!: (src: string) => void
  vi.mocked(getCachedFavicon).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    })
  )
  const close = watchBookmarkIcon(key, undefined, "preview", publish)
  await vi.advanceTimersByTimeAsync(350)
  vi.mocked(subscribeFavicon).mock.calls[0][0](key)
  resolve("blob:old")
  await vi.advanceTimersByTimeAsync(0)
  expect(publish).toHaveBeenCalledExactlyOnceWith({
    src: "blob:icon",
    color: "#dd6051",
  })
  close()
  watchBookmarkIcon(key, "data:image/webp;base64,old", "preview", publish)()
  await vi.advanceTimersByTimeAsync(0)
  expect(publish).toHaveBeenCalledTimes(1)
})

test("editor and popup never fall through to network, and pinned icons bypass favicon lookup", async () => {
  vi.mocked(readStoredFavicon).mockResolvedValue(null)
  const close = watchBookmarkIcon(key, undefined, "cache", publish)
  await vi.advanceTimersByTimeAsync(0)
  expect(publish).toHaveBeenCalledWith({ src: null, color: undefined })
  close()
  const stop = watchBookmarkIcon(
    key,
    "data:image/webp;base64,custom",
    "cache",
    publish
  )
  await vi.advanceTimersByTimeAsync(0)
  expect(readStoredFavicon).toHaveBeenCalledExactlyOnceWith(key)
  expect(readIconSample).toHaveBeenCalledExactlyOnceWith(
    "data:image/webp;base64,custom"
  )
  expect(getCachedFavicon).not.toHaveBeenCalled()
  stop()
})
