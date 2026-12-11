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
    "main.tsx": 'import "@/stores/relative"; import "@/stores/aliased"',
    "stores/relative.ts": 'import "@/lib/load-locale"',
    "lib/load-locale.ts":
      "export const load = (locale: string) => import(`../i18n/locales/${locale}/core.ts`)",
    "stores/aliased.ts":
      "export const load = (locale: string) => import(`@/i18n/locales/${locale}/core.ts`)",
    "i18n/locales/en/core.ts": "export {}",
  })
  expect(result.status, result.stderr).toBe(1)
  expect(result.stderr).not.toContain("Orphan source modules")
  expect(result.stderr).toContain(
    "src/stores/relative.ts -> src/lib/load-locale.ts -> src/i18n/locales/en/core.ts"
  )
  expect(result.stderr).toContain(
    "src/stores/aliased.ts -> src/i18n/locales/en/core.ts"
  )
})

it("enforces import direction and storage boundaries for hooks", async () => {
  const result = await verifyArchitecture({
    "main.tsx":
      'import "@/hooks/use-view"; import "@/hooks/use-image"; import "@/lib/clock"; import "@/stores/clock"; import "@/application/clock"',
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
  expect(result.stderr).not.toContain("Orphan source modules")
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

it("forbids runtime React and react-i18next imports across src/lib while allowing type-only imports", async () => {
  const failing = await verifyArchitecture({
    "main.tsx":
      'import "@/lib/a"; import "@/lib/b"; import "@/lib/c"; import "@/lib/d"; import "@/lib/e"; import "@/lib/f"',
    "lib/a.ts": 'import React from "react"',
    "lib/b.ts": 'import { createRoot } from "react-dom/client"',
    "lib/c.ts": 'import { useTranslation } from "react-i18next"',
    "lib/d.ts": 'export const load = () => import("react")',
    "lib/e.ts":
      'import { type ReactNode } from "react"; export type Child = ReactNode',
    "lib/f.tsx": "export const node = <div />",
  })

  expect(failing.status, failing.stderr).toBe(1)
  expect(failing.stderr).toContain(
    "src/lib modules must not have runtime React or react-i18next dependencies:"
  )
  expect(failing.stderr).toContain("src/lib/a.ts -> react")
  expect(failing.stderr).toContain("src/lib/b.ts -> react-dom/client")
  expect(failing.stderr).toContain("src/lib/c.ts -> react-i18next")
  expect(failing.stderr).toContain("src/lib/d.ts -> react")
  expect(failing.stderr).toContain("src/lib/e.ts -> react")
  expect(failing.stderr).toContain("src/lib/f.tsx -> react/jsx-runtime")

  const passing = await verifyArchitecture({
    "main.tsx": 'import "@/lib/types"',
    "lib/types.ts":
      'import type { CSSProperties } from "react"; export type Style = CSSProperties | import("react").Key',
  })
  expect(passing.status, passing.stderr).toBe(0)
})

it("forbids UI layers from importing app storage, dexie app repository, or backup codec", async () => {
  const failing = await verifyArchitecture({
    "main.tsx":
      'import "@/components/app"; import "@/pages/backup"; import "@/hooks/use-app"',
    "components/app.tsx":
      'import type { AppStorage } from "@/lib/apps/storage"',
    "pages/backup.tsx": 'import { encodeBackup } from "../lib/backup-codec"',
    "hooks/use-app.ts":
      'import { DexieAppRepository } from "@/lib/apps/dexie-app-repository"',
    "lib/apps/storage.ts": "export type AppStorage = {}",
    "lib/apps/dexie-app-repository.ts": "export class DexieAppRepository {}",
    "lib/backup-codec.ts": "export const encodeBackup = () => {}",
  })

  expect(failing.status, failing.stderr).toBe(1)
  expect(failing.stderr).toContain(
    "src/components/app.tsx -> @/lib/apps/storage"
  )
  expect(failing.stderr).toContain(
    "src/pages/backup.tsx -> ../lib/backup-codec"
  )
  expect(failing.stderr).toContain(
    "src/hooks/use-app.ts -> @/lib/apps/dexie-app-repository"
  )

  const passing = await verifyArchitecture({
    "main.tsx": 'import "@/components/app"',
    "components/app.tsx":
      'import type { AppStorage } from "@/application/apps"; import type { AppId } from "@/lib/apps/ids"; export const id: AppId = "settings"; export type S = AppStorage',
    "application/apps.ts":
      'export type { AppStorage } from "@/lib/apps/storage"',
    "lib/apps/storage.ts": "export type AppStorage = {}",
    "lib/apps/ids.ts": 'export type AppId = "settings"',
  })
  expect(passing.status, passing.stderr).toBe(0)
})

it("isolates core sync engine modules from concrete sync backends", async () => {
  const failing = await verifyArchitecture({
    "main.tsx": 'import "@/application/sync/index"',
    "application/sync/index.ts":
      'import "./engine"; import "@/application/sync/backends/webdav/settings"',
    "application/sync/engine.ts":
      'import { testWebdav } from "./backends/webdav/client"; export { testWebdav }',
    "application/sync/backends/webdav/client.ts": "export const testWebdav = 1",
    "application/sync/backends/webdav/settings.ts": "export const webdav = 1",
  })

  expect(failing.status, failing.stderr).toBe(1)
  expect(failing.stderr).toContain(
    "Core sync engine modules must not import concrete sync backends directly:"
  )
  expect(failing.stderr).toContain(
    "src/application/sync/engine.ts -> ./backends/webdav/client"
  )
  expect(failing.stderr).toContain(
    "src/application/sync/index.ts -> @/application/sync/backends/webdav/settings"
  )

  const passing = await verifyArchitecture({
    "main.tsx": 'import "@/application/sync/index"',
    "application/sync/index.ts":
      'import "./engine"; import "./provider"; export const sync = 1',
    "application/sync/engine.ts": "export const engine = 1",
    "application/sync/provider.ts":
      'import { webdav } from "./backends/webdav/settings"; export { webdav }',
    "application/sync/backends/webdav/settings.ts":
      'import { client } from "./client"; export const webdav = client',
    "application/sync/backends/webdav/client.ts": "export const client = 1",
  })
  expect(passing.status, passing.stderr).toBe(0)
})

it("detects orphan source modules while allowing entrypoints", async () => {
  const failing = await verifyArchitecture({
    "main.tsx": 'import "@/lib/used"',
    "popup.tsx": 'import "@/lib/used"',
    "lib/used.ts": "export const used = 1",
    "components/orphan.tsx": 'import "./orphan"; export const orphan = 1',
  })

  expect(failing.status, failing.stderr).toBe(1)
  expect(failing.stderr).toContain(
    "Orphan source modules with zero importers in src/ (1):"
  )
  expect(failing.stderr).toContain("src/components/orphan.tsx")
})
