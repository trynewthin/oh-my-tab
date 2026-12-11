import { spawnSync } from "node:child_process"
import {
  copyFile,
  mkdir,
  mkdtemp,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"

async function verifyArchitecture(sources: Record<string, string>) {
  const root = await mkdtemp(join(tmpdir(), "omt-architecture-"))
  try {
    const script = "scripts/verification/verify-architecture.mjs"
    const scriptPath = join(root, script)
    await mkdir(dirname(scriptPath), { recursive: true })
    await copyFile(new URL(`../../${script}`, import.meta.url), scriptPath)
    await symlink(
      fileURLToPath(new URL("../../node_modules", import.meta.url)),
      join(root, "node_modules"),
      "junction"
    )
    await Promise.all(
      Object.entries(sources).map(async ([file, source]) => {
        const target = join(root, "src", file)
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, source)
      })
    )

    return spawnSync(process.execPath, [scriptPath], {
      encoding: "utf8",
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

it("detects store localization through relative and aliased template imports", async () => {
  const result = await verifyArchitecture({
    "stores/relative.ts": 'import "@/lib/load-locale"',
    "lib/load-locale.ts":
      "export const load = (locale: string) => import(`../i18n/locales/${locale}/core.ts`)",
    "stores/aliased.ts":
      "export const load = (locale: string) => import(`@/i18n/locales/${locale}/core.ts`)",
    "i18n/locales/en/core.ts": "export {}",
  })
  expect(result.status, result.stderr).toBe(1)
  expect(result.stderr).toContain(
    "src/stores/relative.ts -> src/lib/load-locale.ts -> src/i18n/locales/en/core.ts"
  )
  expect(result.stderr).toContain(
    "src/stores/aliased.ts -> src/i18n/locales/en/core.ts"
  )
})

it("enforces import direction and storage boundaries for hooks", async () => {
  const result = await verifyArchitecture({
    "hooks/use-view.ts": 'import "@/components/view"; import "../pages/home"',
    "hooks/use-image.ts":
      'import "@/lib/storage"; import "../lib/data/assets"; import "@/lib/migrations/pipeline"',
    "hooks/use-clock.ts": "export {}",
    "lib/clock.ts": 'import "@/hooks/use-clock"',
    "stores/clock.ts": 'import "../hooks/use-clock"',
    "application/clock.ts": 'import "@/hooks/use-clock"',
    "components/view.tsx": "export {}",
    "pages/home.tsx": "export {}",
    "lib/storage.ts": "export {}",
    "lib/data/assets.ts": "export {}",
    "lib/migrations/pipeline.ts": "export {}",
  })

  expect(result.status, result.stderr).toBe(1)
  for (const area of ["lib", "stores", "application"]) {
    expect(result.stderr).toContain(
      `src/${area}/clock.ts -> src/hooks/use-clock.ts (${area} must not depend on hooks)`
    )
  }
  expect(result.stderr).toContain(
    "src/hooks/use-view.ts -> src/components/view.tsx (hooks must not depend on components)"
  )
  expect(result.stderr).toContain(
    "src/hooks/use-view.ts -> src/pages/home.tsx (hooks must not depend on pages)"
  )
  for (const specifier of [
    "@/lib/storage",
    "../lib/data/assets",
    "@/lib/migrations/pipeline",
  ]) {
    expect(result.stderr).toContain(`src/hooks/use-image.ts -> ${specifier}`)
  }
})
