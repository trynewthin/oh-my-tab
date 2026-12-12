import { afterEach, expect, test, vi } from "vitest"
import { analyzeIconPixels } from "@/lib/appearance/icon-color"
import { readIconSample, sampleIcon } from "@/lib/appearance/icon-sampling"

function pixels(hex: string, count = 1, alpha = 255) {
  const rgb = parseInt(hex, 16)
  return Array.from({ length: count }, () => [
    rgb >> 16,
    (rgb >> 8) & 255,
    rgb & 255,
    alpha,
  ]).flat()
}
function color(rgba: number[]) {
  return analyzeIconPixels(new Uint8ClampedArray(rgba), 16)?.color
}

test.each([
  ["1db954", "#46ab5e"],
  ["ff0000", "#dd6051"],
  ["ffdd00", "#bfa618"],
  ["003399", "#4d78ca"],
  ["ffff00", "#afaf00"],
  ["0000ff", "#4b78db"],
])("normalizes a 16×16 %s icon within the sRGB gamut", (hex, expected) => {
  expect(color(pixels(hex, 256))).toBe(expected)
})

test("multicolor logos select a real cluster with stable tie breaking", () => {
  for (const palette of [
    ["4285f4", "ea4335", "fbbc05", "34a853"],
    ["f24e1e", "ff7262", "a259ff", "1abcfe", "0acf83"],
  ]) {
    const blocks = palette.map((hex) => pixels(hex, 32))
    const result = color(blocks.flat())
    expect(blocks.map(color)).toContain(result)
    expect(color(blocks.reverse().flat())).toBe(result)
  }
  expect(
    color([
      ...pixels("ff0000", 20),
      ...pixels("fe0000", 20),
      ...pixels("003399", 30),
    ])
  ).toMatch(/^#dd60/)
})

test("uses alpha-weighted coverage and ignores neutral backgrounds at 8%", () => {
  for (const base of ["ffffff", "000000", "999999"]) {
    expect(color([...pixels(base, 92), ...pixels("ff0000", 8)])).toBe("#dd6051")
    expect(color([...pixels(base, 93), ...pixels("ff0000", 7)])).toBe("#9297a5")
    expect(color([...pixels(base, 92), ...pixels("ff0000", 8, 128)])).toBe(
      "#9297a5"
    )
  }
  expect(color([...pixels("ffffff", 200), ...pixels("000000", 56)])).toBe(
    "#9297a5"
  )
  expect(color([...pixels("ff0000", 30, 51), ...pixels("003399", 10)])).toBe(
    "#4d78ca"
  )
})

test("ignores transparent and incomplete pixels and measures the alpha boundary", () => {
  for (const input of [
    [],
    [255, 0, 0],
    pixels("000000", 256, 0),
    pixels("ffffff", 256, 50),
  ])
    expect(analyzeIconPixels(new Uint8ClampedArray(input), 16)).toBeNull()
  expect(color(pixels("ff0000", 1, 51))).toBe("#dd6051")
  const rgba = new Uint8ClampedArray(pixels("000000", 25))
  rgba.set(pixels("ffffff"), 12 * 4)
  expect(analyzeIconPixels(rgba, 5)?.edgeLuminance).toBe(0)
})

afterEach(() => vi.unstubAllGlobals())
test("sampling is local, respects aspect ratio, caches by src and tolerates tainted canvas", async () => {
  const drawImage = vi.fn()
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      drawImage,
      getImageData: () => ({ data: new Uint8ClampedArray(pixels("ff0000")) }),
    }),
  }
  vi.stubGlobal("document", { createElement: () => canvas })
  const image = {
    naturalWidth: 128,
    naturalHeight: 64,
    src: "blob:large",
  } as HTMLImageElement
  const result = sampleIcon(image)
  expect(drawImage).toHaveBeenCalledWith(image, 0, 0, 32, 16)
  expect(await readIconSample(image.src)).toBe(result)
  expect(sampleIcon(image)).toBe(result)
  expect(drawImage).toHaveBeenCalledTimes(1)
  const small = {
    ...image,
    naturalWidth: 16,
    naturalHeight: 16,
    src: "blob:small",
  }
  sampleIcon(small)
  expect(drawImage).toHaveBeenCalledWith(small, 0, 0, 16, 16)
  drawImage.mockImplementation(() => {
    throw new Error("tainted")
  })
  expect(sampleIcon({ ...image, src: "blob:tainted" })).toBeNull()
  const Image = vi.fn()
  vi.stubGlobal("Image", Image)
  expect(await readIconSample("https://remote.test/icon")).toBeNull()
  expect(Image).not.toHaveBeenCalled()
})
