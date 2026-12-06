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

it("detects store localization through relative and aliased template imports", async () => {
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
    const sources = {
      "stores/relative.ts": 'import "@/lib/load-locale"',
      "lib/load-locale.ts":
        "export const load = (locale: string) => import(`../i18n/locales/${locale}/core.ts`)",
      "stores/aliased.ts":
        "export const load = (locale: string) => import(`@/i18n/locales/${locale}/core.ts`)",
      "i18n/locales/en/core.ts": "export {}",
    }
    await Promise.all(
      Object.entries(sources).map(async ([file, source]) => {
        const target = join(root, "src", file)
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, source)
      })
    )

    const result = spawnSync(process.execPath, [scriptPath], {
      encoding: "utf8",
    })
    expect(result.status, result.stderr).toBe(1)
    expect(result.stderr).toContain(
      "src/stores/relative.ts -> src/lib/load-locale.ts -> src/i18n/locales/en/core.ts"
    )
    expect(result.stderr).toContain(
      "src/stores/aliased.ts -> src/i18n/locales/en/core.ts"
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
