import { expect, test } from "@playwright/test"
import { resolve } from "node:path"
import { build } from "vite"
import type * as Probe from "../helpers/sun-caustics-probe"

test.use({ deviceScaleFactor: 2 })

test("WebGL2 caustics match CPU lighting, row coordinates and alpha across context loss", async ({
  page,
}) => {
  const output = await build({
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "@": resolve("src") } },
    build: {
      write: false,
      lib: {
        entry: resolve("tests/helpers/sun-caustics-probe.ts"),
        name: "Caustics",
        formats: ["iife"],
      },
    },
  })
  const [bundle] = Array.isArray(output) ? output : [output]
  if (!("output" in bundle)) throw new Error("Expected a one-shot Vite build")
  const entry = bundle.output.find(
    (chunk) => chunk.type === "chunk" && chunk.isEntry
  )
  if (entry?.type !== "chunk") throw new Error("Missing caustics test bundle")
  await page.addScriptTag({ content: entry.code })
  const result = await page.evaluate(() =>
    (window as unknown as { Caustics: typeof Probe }).Caustics.probe()
  )
  expect(result.sources).toBe(1)
  expect(result.backend).toBe("webgl2")
  expect(result.recovery.max).toBeLessThanOrEqual(1)
  for (const { backend, formula, fallback } of result.errors) {
    expect(backend).toBe("canvas2d")
    expect(formula.mean).toBeLessThan(0.3)
    expect(formula.max).toBeLessThan(5)
    expect(fallback.mean).toBeLessThan(5)
  }
})
