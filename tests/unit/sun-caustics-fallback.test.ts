import { afterEach, expect, test, vi } from "vitest"
import { DEFAULT_SUN_CAUSTICS } from "@/lib/material/sun-caustics"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

test.each(["unsupported", "exception", "link failure"])(
  "paints CPU caustics on every card when WebGL2 initialization fails (%s)",
  async (mode) => {
    const { createSunCausticsCanvas } =
      await import("@/components/effects/sun-caustics-canvas")
    const putImageData = vi.fn()
    const ctx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      putImageData,
      createImageData: (width: number, height: number) => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
    }
    const webgl = vi.fn(() => {
      if (mode === "unsupported") return null
      if (mode === "exception") throw new Error("WebGL disabled")
      return {
        isContextLost: () => false,
        createProgram: () => ({}),
        createShader: () => ({}),
        shaderSource: vi.fn(),
        compileShader: vi.fn(),
        attachShader: vi.fn(),
        deleteShader: vi.fn(),
        linkProgram: vi.fn(),
        getProgramParameter: () => false,
        deleteProgram: vi.fn(),
      }
    })
    const canvas = () =>
      Object.assign(new EventTarget(), {
        dataset: {},
        getContext: (kind: string) => (kind === "webgl2" ? webgl() : ctx),
      }) as unknown as HTMLCanvasElement
    vi.stubGlobal("document", { createElement: canvas })
    vi.stubGlobal("window", { devicePixelRatio: 2 })
    for (const seed of [1, 2]) {
      const target = canvas()
      const renderer = createSunCausticsCanvas(target, seed)!
      renderer.update({
        width: 48,
        height: 24,
        coverage: 65,
        rowOffsetPx: 54,
        color: "#9297a5",
        dark: true,
        params: DEFAULT_SUN_CAUSTICS,
      })
      renderer.paint(3, 1)
      renderer.paint(4, 1)
      expect(target.dataset.renderer).toBe("canvas2d")
    }
    expect(webgl).toHaveBeenCalledOnce()
    expect(ctx.drawImage).toHaveBeenCalledTimes(4)
    for (const [image] of putImageData.mock.calls) {
      expect(
        image.data.some((n: number, i: number) => i % 4 === 3 && n > 0)
      ).toBe(true)
    }
  }
)
