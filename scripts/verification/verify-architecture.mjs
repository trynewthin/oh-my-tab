import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import ts from "typescript"

// Only static imports participate in cycle detection; dynamic imports still
// obey boundary rules and are checked for runtime localization dependencies.

const root = path.resolve(import.meta.dirname, "../..")
const sourceDir = path.join(root, "src")
const extensions = [".ts", ".tsx"]

const boundaryRules = [
  {
    from: "lib",
    to: ["application", "components", "hooks", "pages", "stores"],
  },
  { from: "application", to: ["components", "hooks", "pages"] },
  { from: "stores", to: ["application", "components", "hooks", "pages"] },
  { from: "hooks", to: ["components", "pages"] },
  { from: "components", to: ["pages"] },
]

const relative = (file) => path.relative(root, file).split(path.sep).join("/")

const isTestFile = (name) => /\.(test|spec)\.[cm]?tsx?$/.test(name)
const isSourceFile = (name) =>
  extensions.includes(path.extname(name)) && !name.endsWith(".d.ts")

async function collectSource(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "__tests__") continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await collectSource(full)))
    else if (isSourceFile(entry.name) && !isTestFile(entry.name))
      files.push(full)
  }
  return files
}

const isTypeOnlyImportClause = (clause) =>
  Boolean(
    clause &&
    (clause.isTypeOnly ||
      (!clause.name &&
        clause.namedBindings &&
        ts.isNamedImports(clause.namedBindings) &&
        clause.namedBindings.elements.length > 0 &&
        clause.namedBindings.elements.every((element) => element.isTypeOnly)))
  )

const isTypeOnlyExport = (node) =>
  Boolean(
    node.isTypeOnly ||
    (node.exportClause &&
      ts.isNamedExports(node.exportClause) &&
      node.exportClause.elements.length > 0 &&
      node.exportClause.elements.every((element) => element.isTypeOnly))
  )

function readSpecifiers(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const specifiers = []
  const add = (literal, kind, runtime) => {
    if (literal && ts.isStringLiteralLike(literal))
      specifiers.push({ specifier: literal.text, kind, runtime })
  }
  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      add(
        node.moduleSpecifier,
        "static",
        !isTypeOnlyImportClause(node.importClause)
      )
    } else if (ts.isExportDeclaration(node)) {
      add(node.moduleSpecifier, "static", !isTypeOnlyExport(node))
    } else if (ts.isImportEqualsDeclaration(node)) {
      if (ts.isExternalModuleReference(node.moduleReference))
        add(node.moduleReference.expression, "static", !node.isTypeOnly)
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      add(node.argument.literal, "dynamic", false)
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      const argument = node.arguments[0]
      if (argument && ts.isTemplateExpression(argument)) {
        for (const specifier of resolveTemplateSpecifiers(
          file,
          argument.head.text
        ))
          specifiers.push({ specifier, kind: "dynamic", runtime: true })
      } else {
        add(argument, "dynamic", true)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return specifiers
}

const files = await collectSource(sourceDir)
const sourceFiles = new Set(files)

function specifierPath(importer, specifier) {
  return specifier.startsWith("@/")
    ? path.join(sourceDir, specifier.slice(2))
    : specifier.startsWith(".")
      ? path.resolve(path.dirname(importer), specifier)
      : null
}

function resolveTemplateSpecifiers(importer, prefix) {
  const slash = prefix.lastIndexOf("/")
  if (slash === -1) return []
  const base = specifierPath(importer, prefix.slice(0, slash + 1))
  if (!base) return []
  const directory = path.resolve(base)
  if (directory !== sourceDir && !directory.startsWith(sourceDir + path.sep))
    return []
  // 用静态前缀保守收集源文件，避免遗漏运行时依赖。
  const candidatePrefix = directory + path.sep + prefix.slice(slash + 1)
  return files
    .filter((file) => file.startsWith(candidatePrefix))
    .map((file) => `@/${relative(file).slice("src/".length)}`)
}

function resolveSpecifier(importer, specifier) {
  const base = specifierPath(importer, specifier)
  if (!base) return null
  const candidates = [
    base,
    ...(base.endsWith(".js")
      ? extensions.map((extension) => base.slice(0, -3) + extension)
      : []),
    ...(base.endsWith(".jsx") ? [base.slice(0, -4) + ".tsx"] : []),
    ...extensions.map((extension) => base + extension),
    ...extensions.map((extension) => path.join(base, `index${extension}`)),
  ]
  return candidates.find((candidate) => sourceFiles.has(candidate)) ?? null
}

function targetPath(importer, specifier) {
  const imported = resolveSpecifier(importer, specifier)
  if (imported) return relative(imported)
  const resolved = specifierPath(importer, specifier)
  return resolved ? relative(resolved) : specifier
}

// importer -> imported -> { static }
const edges = new Map()
const specifiersByFile = new Map()
for (const file of files) {
  const outgoing = new Map()
  edges.set(file, outgoing)
  const specifiers = readSpecifiers(file, await readFile(file, "utf8"))
  specifiersByFile.set(file, specifiers)
  for (const { specifier, kind, runtime } of specifiers) {
    const target = resolveSpecifier(file, specifier)
    if (!target) continue
    const edge = outgoing.get(target) ?? { static: false, runtime: false }
    edge.static ||= kind === "static"
    edge.runtime ||= runtime
    outgoing.set(target, edge)
  }
}

const area = (file) => relative(file).split("/")[1]
const gridLayer = (file) => {
  const [, category, feature, layer] = relative(file).split("/")
  if (category !== "components" || feature !== "grid") return null
  if (layer === "tiles" || layer === "shared") return layer
  return "engine"
}

const violations = []
for (const [importer, outgoing] of edges) {
  const rule = boundaryRules.find(
    (candidate) => candidate.from === area(importer)
  )
  const fromLayer = gridLayer(importer)
  for (const imported of outgoing.keys()) {
    if (rule?.to.includes(area(imported)))
      violations.push({
        importer,
        imported,
        from: rule.from,
        to: area(imported),
      })
    const toLayer = gridLayer(imported)
    if (
      (fromLayer === "tiles" && toLayer === "engine") ||
      (fromLayer === "shared" && toLayer && toLayer !== "shared")
    )
      violations.push({
        importer,
        imported,
        from: `grid/${fromLayer}`,
        to: `grid/${toLayer}`,
      })
  }
}
violations.sort(
  (a, b) =>
    relative(a.importer).localeCompare(relative(b.importer)) ||
    relative(a.imported).localeCompare(relative(b.imported))
)

const staticEdges = new Map()
for (const [importer, outgoing] of edges)
  staticEdges.set(
    importer,
    [...outgoing].filter(([, edge]) => edge.static).map(([target]) => target)
  )

const cycles = []
const cycleKeys = new Set()
const state = new Map()
const stack = []

function recordCycle(cycle) {
  const body = cycle.slice(0, -1)
  const key = body
    .map((_, index) => [...body.slice(index), ...body.slice(0, index)])
    .map((rotation) => rotation.map(relative).join(" -> "))
    .sort()[0]
  if (cycleKeys.has(key)) return
  cycleKeys.add(key)
  cycles.push(key)
}

function visit(node) {
  state.set(node, 1)
  stack.push(node)
  for (const next of staticEdges.get(node) ?? []) {
    const status = state.get(next) ?? 0
    if (status === 1) recordCycle([...stack.slice(stack.indexOf(next)), next])
    else if (status === 0) visit(next)
  }
  stack.pop()
  state.set(node, 2)
}

for (const file of files) if ((state.get(file) ?? 0) === 0) visit(file)
cycles.sort()

const domainRoots = [
  "data/config",
  "data/commands",
  "data/idempotency",
  "data/asset-gc",
  "data/write-coordinator",
  "data/envelope",
  "data/codec",
  "data/workspace",
  "data/repository",
  "migrations/pipeline",
  "migrations/steps/v1-to-v5",
].map((name) => path.join(sourceDir, "lib", `${name}.ts`))
const domainFiles = new Set()
function visitDomain(file) {
  if (domainFiles.has(file)) return
  domainFiles.add(file)
  for (const target of edges.get(file)?.keys() ?? []) visitDomain(target)
}
domainRoots.forEach(visitDomain)
for (const file of files)
  if (relative(file).startsWith("src/lib/home/")) visitDomain(file)
const domainViolations = []
for (const file of domainFiles) {
  for (const { specifier } of specifiersByFile.get(file) ?? [])
    if (
      /^(?:react(?:-dom|-i18next)?|zustand|dexie)(?:\/|$)/.test(specifier) ||
      specifier.startsWith("@/i18n") ||
      /\/(?:i18n|stores|application|components|pages)(?:\/|\.)/.test(specifier)
    )
      domainViolations.push(`${relative(file)} -> ${specifier}`)
}

const libReactViolations = []
for (const [file, specifiers] of specifiersByFile) {
  if (area(file) !== "lib") continue
  for (const { specifier, runtime } of specifiers) {
    if (runtime && /^react(?:-dom|-i18next)?(?:\/|$)/.test(specifier))
      libReactViolations.push(`${relative(file)} -> ${specifier}`)
  }
}

const dataLocalizationViolations = []
for (const [file, specifiers] of specifiersByFile) {
  if (!relative(file).startsWith("src/lib/data/")) continue
  for (const { specifier } of specifiers) {
    const imported = resolveSpecifier(file, specifier)
    if (imported && area(imported) === "i18n")
      dataLocalizationViolations.push(`${relative(file)} -> ${specifier}`)
  }
}

const storeViolations = []
for (const [file, specifiers] of specifiersByFile) {
  if (area(file) !== "stores") continue
  const importer = relative(file)
  for (const { specifier } of specifiers) {
    const imported = resolveSpecifier(file, specifier)
    if (!imported || area(imported) !== "stores") continue
    const isHomeSliceComposition =
      (importer === "src/stores/home-settings-store.ts" ||
        importer.startsWith("src/stores/home/")) &&
      relative(imported).startsWith("src/stores/home/")
    if (!isHomeSliceComposition)
      storeViolations.push(`${importer} -> ${specifier}`)
  }
}

const uiForbiddenLibPattern =
  /^src\/lib\/(?:storage|backup-codec|apps\/(?:storage|dexie-app-repository))(?:\.[cm]?[jt]sx?|\/|$)|^src\/lib\/(?:data|migrations)(?:\/|$)/

const uiStorageViolations = []
for (const [file, specifiers] of specifiersByFile) {
  if (!["components", "hooks", "pages"].includes(area(file))) continue
  for (const { specifier } of specifiers) {
    if (uiForbiddenLibPattern.test(targetPath(file, specifier)))
      uiStorageViolations.push(`${relative(file)} -> ${specifier}`)
  }
}

const syncBackendViolations = []
for (const [file, specifiers] of specifiersByFile) {
  const importer = relative(file)
  if (
    !importer.startsWith("src/application/sync/") ||
    importer.startsWith("src/application/sync/backends/") ||
    importer === "src/application/sync/provider.ts"
  )
    continue
  for (const { specifier } of specifiers) {
    if (
      targetPath(file, specifier).startsWith("src/application/sync/backends/")
    )
      syncBackendViolations.push(`${importer} -> ${specifier}`)
  }
}

const entrypoints = new Set(["src/main.tsx", "src/popup.tsx"])
const importedFiles = new Set()
for (const [importer, outgoing] of edges) {
  for (const target of outgoing.keys()) {
    if (target !== importer) importedFiles.add(target)
  }
}
const orphanModules = files
  .filter(
    (file) => !entrypoints.has(relative(file)) && !importedFiles.has(file)
  )
  .map(relative)
  .sort()

const storeLocalizationViolations = []
for (const file of files) {
  if (area(file) !== "stores") continue
  const visited = new Set([file])
  function findLocalizationPath(importer) {
    for (const [target, edge] of edges.get(importer) ?? []) {
      if (!edge.runtime || visited.has(target)) continue
      if (area(target) === "i18n") return [importer, target]
      visited.add(target)
      const downstream = findLocalizationPath(target)
      if (downstream) return [importer, ...downstream]
    }
  }
  const route = findLocalizationPath(file)
  if (route) storeLocalizationViolations.push(route.map(relative).join(" -> "))
}

let failed = false
if (domainViolations.length) {
  failed = true
  console.error(
    "Data contracts/domain services must remain independent of UI and platform adapters:"
  )
  domainViolations.forEach((violation) => console.error(`  ${violation}`))
}
if (libReactViolations.length) {
  failed = true
  console.error(
    "src/lib modules must not have runtime React or react-i18next dependencies:"
  )
  libReactViolations.forEach((violation) => console.error(`  ${violation}`))
}
if (dataLocalizationViolations.length) {
  failed = true
  console.error("Data modules must not import application translations:")
  dataLocalizationViolations.forEach((violation) =>
    console.error(`  ${violation}`)
  )
}
if (storeViolations.length) {
  failed = true
  console.error("Stores must remain independent of other stores:")
  storeViolations.forEach((violation) => console.error(`  ${violation}`))
}
if (uiStorageViolations.length) {
  failed = true
  console.error(
    "Components, hooks and pages must access storage through application APIs:"
  )
  uiStorageViolations.forEach((violation) => console.error(`  ${violation}`))
}
if (syncBackendViolations.length) {
  failed = true
  console.error(
    "Core sync engine modules must not import concrete sync backends directly:"
  )
  syncBackendViolations.forEach((violation) => console.error(`  ${violation}`))
}
if (orphanModules.length) {
  failed = true
  console.error(
    `Orphan source modules with zero importers in src/ (${orphanModules.length}):`
  )
  orphanModules.forEach((file) => console.error(`  ${file}`))
}
if (storeLocalizationViolations.length) {
  failed = true
  console.error(
    "Stores must not load translations through runtime dependencies:"
  )
  storeLocalizationViolations.forEach((violation) =>
    console.error(`  ${violation}`)
  )
}
if (violations.length) {
  failed = true
  console.error(`Forbidden import directions (${violations.length}):`)
  for (const { importer, imported, from, to } of violations)
    console.error(
      `  ${relative(importer)} -> ${relative(imported)} ` +
        `(${from} must not depend on ${to})`
    )
}
if (cycles.length) {
  failed = true
  console.error(`Internal import cycles (${cycles.length}):`)
  for (const cycle of cycles) console.error(`  ${cycle}`)
}
if (failed) {
  console.error("FAIL: architecture boundaries are violated.")
  process.exitCode = 1
} else {
  console.log(
    `PASS: ${files.length} modules, 0 architecture violations, 0 static cycles.`
  )
}
