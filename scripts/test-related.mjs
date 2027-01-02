#!/usr/bin/env node
/**
 * 增量影响面选测（本地日常迭代 / 提交推送前的快速测试门禁）。
 *
 * 背景：根 `pnpm test` 把 6 个包用 `&&` 串行跑全量（5,400+ 用例），本地耗时很长；
 * 而 CI（.github/workflows/ci.yml）本身以多 runner 矩阵并行跑全量测试（PR → main 由 check 门禁兜底）。
 * 本脚本按「变更文件 → 真正相关的测试文件」精准选测，用于日常迭代与推送前本地快验：
 * - 组件源码/契约/词包改动：按组件 kebab type 与 meta `type` 精确匹配测试文件名及 Schema `type: '<t>'`；
 * - 直接改测试文件：只跑该测试文件；
 * - 纯文档 / 规则 / 规范 Markdown：不跑 vitest（无 vitest 影响面）；
 * - 核心枢纽模块（manager、panel-metadata、SchemaRenderer、register 等被数百测试共享的文件）：
 *   保守回退到对应受影响包的全量测试（安全优先，不因为省时间漏测共享逻辑）。
 *
 * 用法：
 *   pnpm test:related                              # 取工作区+暂存相对 HEAD 的变更 + 未跟踪新文件
 *   pnpm test:related -- --base origin/dev         # 取 origin/dev...HEAD 的提交变更 + 工作区变更（推送前推荐）
 *   pnpm test:related -- --cached                  # 只算已暂存（git add 后）变更
 *   pnpm test:related -- --files <path...>         # 指定文件计算影响面（便于测试/排查）
 *   pnpm test:related -- --dry-run                 # 只打印选中的测试文件与回退原因，不执行
 */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2).filter((a) => a !== '--')
const flags = { base: '', cached: false, dryRun: false, files: [], help: false }
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (a === '--base') flags.base = args[++i] || ''
  else if (a === '--cached') flags.cached = true
  else if (a === '--dry-run') flags.dryRun = true
  else if (a === '--help' || a === '-h') flags.help = true
  else if (a === '--files') {
    while (i + 1 < args.length && !args[i + 1].startsWith('--')) flags.files.push(args[++i])
  }
}

if (flags.help) {
  console.log('Usage: pnpm test:related [-- --base <ref> | --cached | --files <paths...> | --dry-run]')
  process.exit(0)
}

function gitLines(cmdArgs) {
  try {
    return execFileSync('git', cmdArgs, { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
  } catch {
    return []
  }
}

function collectChangedFiles() {
  if (flags.files.length) return [...new Set(flags.files.map((f) => path.relative(rootDir, path.resolve(rootDir, f))))]
  const set = new Set()
  if (flags.base) {
    for (const f of gitLines(['diff', '--name-only', '--diff-filter=ACMR', `${flags.base}...HEAD`])) set.add(f)
  }
  if (flags.cached) {
    for (const f of gitLines(['diff', '--name-only', '--cached', '--diff-filter=ACMR'])) set.add(f)
  } else {
    for (const f of gitLines(['diff', '--name-only', '--diff-filter=ACMR', 'HEAD'])) set.add(f)
  }
  for (const f of gitLines(['ls-files', '--others', '--exclude-standard'])) set.add(f)
  return [...set].sort()
}

function walkTestFiles(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkTestFiles(full))
    else if (/\.test\.[cm]?[jt]sx?$/.test(entry.name)) out.push(full)
  }
  return out.sort()
}

const PACKAGES = {
  formula: { dir: 'packages/vamis-formula', filter: '@maxid-open/vamis-formula', testDirs: ['__tests__', 'src'] },
  core: { dir: 'packages/vamis-core', filter: '@maxid-open/vamis-core', testDirs: ['__tests__'] },
  pro: { dir: 'packages/vamis-pro', filter: '@maxid-open/vamis-pro', testDirs: ['src', '__tests__'] },
  crypto: { dir: 'packages/vamis-crypto', filter: '@maxid-open/vamis-crypto', testDirs: ['__tests__', 'src'] },
  editor: { dir: 'packages/vamis-editor', filter: '@maxid-open/vamis-editor', testDirs: ['src'] },
  sdk: { dir: 'packages/vamis-sdk', filter: '@maxid-open/vamis-sdk', testDirs: ['__tests__'] },
}

const testIndex = new Map()
for (const [key, pkg] of Object.entries(PACKAGES)) {
  const files = [...new Set(pkg.testDirs.flatMap((d) => walkTestFiles(path.join(rootDir, pkg.dir, d))))]
  const records = files.map((abs) => {
    const rel = path.relative(rootDir, abs)
    return { abs, rel, base: path.basename(abs), text: null }
  })
  testIndex.set(key, records)
}

function getText(rec) {
  if (rec.text === null) {
    try {
      rec.text = fs.readFileSync(rec.abs, 'utf8')
    } catch {
      rec.text = ''
    }
  }
  return rec.text
}

function kebab(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const selected = new Map(Object.keys(PACKAGES).map((k) => [k, new Set()]))
const reasons = []
let fullRoot = false
const fullPackages = new Set()
let needStaticGuards = false
let needPlanCheck = false

function addTest(pkgKey, abs, reason) {
  selected.get(pkgKey)?.add(abs)
  if (reason && reasons.length < 12 && !reasons.includes(reason)) reasons.push(reason)
}

function markFullPackage(pkgKey, reason) {
  fullPackages.add(pkgKey)
  reasons.push(reason)
}

const HUB_EDITOR_FILES = new Set([
  'manager.ts', 'panel-metadata.ts', 'panels.ts', 'builtins.ts', 'property-contract.ts',
  'style-contract.ts', 'VamisEditor.vue', 'SchemaControls.vue', 'node-source.ts', 'fallback-plugin.ts',
])
const HUB_VAMIS_FILES = new Set([
  'contracts.ts', 'register.ts', 'renderer-defs.ts', 'renderer-loaders.ts', 'index.ts', 'VamisApp.vue',
])
const HUB_CORE_FILES = new Set([
  'SchemaRenderer.vue', 'scope.ts', 'index.ts', 'VamisRoot.vue', 'actions/run.ts', 'envelope.ts', 'component-contract.ts',
])

function matchTestsByTokens(tokens) {
  const GENERIC = new Set(['object', 'string', 'boolean', 'number', 'array', 'integer', 'function', 'any'])
  const unique = [...new Set(tokens.filter((t) => t && !GENERIC.has(t)))]
  for (const pkgKey of Object.keys(PACKAGES)) {
    for (const rec of testIndex.get(pkgKey)) {
      const baseLower = rec.base.toLowerCase()
      // 文件名命中 kebab 词根
      if (unique.some((t) => t.length >= 2 && baseLower.includes(t))) {
        addTest(pkgKey, rec.abs)
        continue
      }
      // 内容命中精确 schema `type: '<token>'`（含多余空格）
      const text = getText(rec)
      if (unique.some((t) => t.length >= 3 && new RegExp(`\\btype\\s*:\\s*['"]${escapeRegExp(t)}['"]`).test(text))) {
        addTest(pkgKey, rec.abs)
      }
    }
  }
}

const changedFiles = collectChangedFiles()

for (const rel of changedFiles) {
  const base = path.basename(rel)

  // 1. 根级配置 / lockfile / workspace 配置 → 全量根测试
  if (rel === 'package.json' || rel === 'pnpm-lock.yaml' || rel === 'pnpm-workspace.yaml' || rel === 'tsconfig.json' || rel.startsWith('scripts/gen-renderer-defs')) {
    fullRoot = true
    reasons.push(`根配置变更 ${rel} → 回退全量 pnpm test`)
    continue
  }

  // 2. 纯 Markdown / 规则 / 进度文档 → 不跑 vitest
  if (rel.endsWith('.md') || rel.startsWith('.cursor/') || rel.endsWith('.mdc')) {
    // 注意：website md 可能有文档围栏守卫测试，单独在下面分支处理；非 website md 无 vitest 影响面
    if (!rel.startsWith('website/')) {
      reasons.push(`文档/规则变更 ${rel} → 无需运行 vitest`)
      continue
    }
  }

  // 3. 样式表 → 样式标尺与品牌静态守卫 + 按文件名线索选测试
  if (rel.endsWith('.css') || rel.endsWith('.scss')) {
    needStaticGuards = true
    reasons.push(`样式表变更 ${rel} → 运行样式标尺/品牌守卫`)
    const stem = base.replace(/\.(css|scss)$/, '')
    if (stem && stem !== 'styles') matchTestsByTokens([kebab(stem)])
    continue
  }

  // 4. 测试文件自身变更 → 精准只跑这些测试文件
  if (/\.test\.[cm]?[jt]sx?$/.test(base)) {
    for (const [pkgKey, records] of testIndex) {
      const rec = records.find((r) => path.relative(rootDir, r.abs) === rel)
      if (rec) addTest(pkgKey, rec.abs, `测试文件 ${rel} 直接运行`)
    }
    needStaticGuards = true
    continue
  }

  // 5. 渲染器组件（.vue / .meta.ts / .locale.ts）→ 按组件 type 匹配
  const rendererMatch = rel.match(/^packages\/vamis\/src\/renderers\/(?:[^/]+\/)?([A-Za-z0-9]+)(?:\.meta|\.locale)?\.(?:vue|ts)$/)
  if (rendererMatch) {
    const stem = rendererMatch[1]
    const tokens = [kebab(stem)]
    const metaPath = path.join(rootDir, path.dirname(rel), `${stem}.meta.ts`)
    if (fs.existsSync(metaPath)) {
      const metaText = fs.readFileSync(metaPath, 'utf8')
      const typeMatch = metaText.match(/export const [A-Z0-9_]+CONTRACT[\s\S]*?\btype:\s*['"]([a-z0-9-]+)['"]/)
      if (typeMatch) tokens.push(typeMatch[1])
      // 只从显式 alias: [...] 数组字面量中取别名，避免把 valueType:'object' 等普通属性字符串误当组件 type
      const aliasBlock = metaText.match(/\balias\s*:\s*\[([^\]]*)\]/)
      if (aliasBlock) {
        for (const m of aliasBlock[1].matchAll(/['"]([a-z][a-z0-9-]{2,30})['"]/g)) {
          tokens.push(m[1])
        }
      }
    }
    matchTestsByTokens(tokens)
    if (/\.(vue|meta\.ts)$/.test(rel)) needStaticGuards = true
    reasons.push(`组件 ${tokens.slice(0, 2).join('/')} 变更 ${rel} → 按 type 匹配相关测试`)
    continue
  }

  // 6. 编辑器源码
  if (rel.startsWith('packages/vamis-editor/src/')) {
    if (HUB_EDITOR_FILES.has(base)) {
      markFullPackage('editor', `编辑器枢纽文件 ${rel} 被数百测试共享 → 回退 editor 包全量`)
    } else {
      const stem = base.replace(/\.(ts|vue|tsx)$/, '')
      matchTestsByTokens([stem.toLowerCase()])
      needStaticGuards = true
      reasons.push(`编辑器模块 ${rel} → 匹配相关编辑器测试`)
    }
    continue
  }

  // 7. vamis 渲染器包非 renderers/ 直文件（extras / register / contracts / 面板契约等）
  if (rel.startsWith('packages/vamis/src/')) {
    if (HUB_VAMIS_FILES.has(base) || rel.includes('/extras/')) {
      markFullPackage('sdk', `渲染器注册/契约枢纽 ${rel} → 回退 sdk 包全量`)
      needStaticGuards = true
    } else {
      const stem = base.replace(/\.(ts|vue)$/, '').replace(/\.meta$/, '').replace(/\.locale$/, '')
      matchTestsByTokens([stem.toLowerCase()])
      needStaticGuards = true
      reasons.push(`渲染器包模块 ${rel} → 按名称匹配相关测试`)
    }
    continue
  }

  // 8. core / ui / formula / pro / crypto 包
  const pkgMatch = rel.match(/^packages\/([^/]+)\/src\/(.+)$/)
  if (pkgMatch) {
    const [, pkgDir, inner] = pkgMatch
    const key = pkgDir === 'vamis' ? 'sdk' : Object.keys(PACKAGES).find((k) => PACKAGES[k].dir.endsWith(pkgDir))
    const isHub = pkgDir === 'vamis-core' && HUB_CORE_FILES.has(base) || pkgDir === 'vamis-ui' && (base === 'index.ts' || base === 'styles.css')
    if (key && isHub) {
      markFullPackage(key, `核心包枢纽文件 ${rel} → 回退 ${key} 包全量`)
    } else if (key) {
      const stem = path.basename(inner).replace(/\.(ts|vue|tsx)$/, '').toLowerCase()
      if (stem.length >= 3) {
        for (const rec of testIndex.get(key)) {
          if (rec.base.toLowerCase().includes(stem)) addTest(key, rec.abs)
        }
      }
      if (key === 'core' || key === 'sdk') needStaticGuards = true
      reasons.push(`包源码 ${rel} → 匹配相关测试`)
    } else {
      // ui 或未知包：转 sdk/core 静态守卫
      needStaticGuards = true
      reasons.push(`UI/共享包源码 ${rel} → 运行静态守卫与相关渲染测试`)
    }
    continue
  }

  // 9. website / playground 文档与活示例 → 文档守卫 + 按文件名线索匹配
  if (rel.startsWith('website/') || rel.startsWith('playground/')) {
    needStaticGuards = true
    const stem = base.replace(/\.(md|vue|ts)$/, '').replace(/\.locale$/, '').toLowerCase()
    for (const rec of testIndex.get('sdk')) {
      if (rec.base === 'registered-component-docs.test.ts' || (stem.length >= 3 && rec.base.toLowerCase().includes(stem))) {
        addTest('sdk', rec.abs)
      }
    }
    reasons.push(`文档站/Playground 变更 ${rel} → 运行文档挂载守卫与相关示例测试`)
    continue
  }

  // 10. scripts / CI / 其他配置
  if (rel.startsWith('scripts/') || rel.startsWith('.github/')) {
    if (rel === 'scripts/test-related.mjs') {
      reasons.push('影响面脚本自身变更 → 不触发额外 vitest')
    } else if (rel.includes('contract-plan')) {
      needPlanCheck = true
      reasons.push('契约计划脚本变更 → 运行 contract:plan:check')
    } else if (rel.includes('version.mjs') || rel.includes('gen-renderer')) {
      needPlanCheck = false
      reasons.push(`版本/注册脚本变更 ${rel} → 运行版本与注册静态守卫`)
      needStaticGuards = true
    } else {
      markFullPackage('sdk', `构建/测试脚本变更 ${rel} → 回退 sdk 包测试`)
    }
    continue
  }

  // 11. 非代码资产（图片、字体等）不触发 vitest
  reasons.push(`非代码资产 ${rel} → 无 vitest 影响面`)
}

const startedAt = Date.now()

function runCommand(command, cmdArgs, label) {
  console.log(`\n>>> ${label}: ${command} ${cmdArgs.join(' ')}`)
  const res = spawnSync(command, cmdArgs, { cwd: rootDir, stdio: 'inherit', env: process.env })
  if (res.status !== 0) {
    console.error(`\n✗ ${label} 失败（退出码 ${res.status}）`)
    process.exit(res.status ?? 1)
  }
}

function printPlanSummary() {
  for (const pkgKey of Object.keys(PACKAGES)) {
    if (fullPackages.has(pkgKey)) {
      console.log(`  - ${pkgKey}: 整包全量测试（回退保护）`)
    } else {
      const list = [...selected.get(pkgKey)].sort()
      if (list.length) {
        console.log(`  - ${pkgKey}: ${list.length} 个测试文件`)
        for (const abs of list.slice(0, 25)) console.log(`      ${path.relative(rootDir, abs)}`)
        if (list.length > 25) console.log(`      ... 及其余 ${list.length - 25} 个`)
      }
    }
  }
}

if (fullRoot) {
  console.log('增量影响面判定：涉及根级配置/锁文件，执行全量 pnpm test。')
  if (flags.dryRun) process.exit(0)
  runCommand('pnpm', ['test'], '全量 pnpm test')
  console.log(`\n✓ 全量门禁通过，用时 ${((Date.now() - startedAt) / 1000).toFixed(1)}s`)
  process.exit(0)
}

// 附加低成本静态守卫（样式标尺、Mock 品牌、包边界、spec 布局，合计执行 <1s）
if (needStaticGuards) {
  const coreRecords = testIndex.get('core')
  for (const guard of ['style-system.test.ts', 'mock-brand.test.ts', 'package-boundary.test.ts', 'spec-layout.test.ts']) {
    const rec = coreRecords.find((r) => r.base === guard)
    if (rec) addTest('core', rec.abs)
  }
}

// 若选中了某个测试文件但所属包在回退整包名单里，交由整包统一跑
const packagesToRun = Object.keys(PACKAGES).filter((pkgKey) => fullPackages.has(pkgKey) || selected.get(pkgKey).size > 0)

console.log('增量影响面选测计划：')
if (reasons.length) {
  for (const r of [...new Set(reasons)].slice(0, 10)) console.log(`  理由: ${r}`)
}
if (!packagesToRun.length && !needPlanCheck) {
  console.log('  - 无相关 vitest 用例受影响（纯文档/规则或脚本非测试改动），跳过 vitest。')
  console.log(`\n✓ 影响面快速检查完成，用时 ${((Date.now() - startedAt) / 1000).toFixed(2)}s`)
  process.exit(0)
}
printPlanSummary()

if (flags.dryRun) {
  console.log('\n（--dry-run 模式，未执行测试）')
  process.exit(0)
}

// 与根 pnpm test 头部一致的轻量注册/版本静态校验（合计 <2s）
if (packagesToRun.length) {
  runCommand('pnpm', ['version:check'], 'version:check')
  runCommand('node', ['scripts/gen-renderer-defs.mjs', '--check'], 'registry:check')
}

if (needPlanCheck) {
  runCommand('node', ['scripts/component-contract-plan.mjs', '--check'], 'contract:plan:check')
}

// 逐包执行（每个包内部使用 --maxWorkers=4），输出按包隔离不串行混杂；首个失败立即退出节省等待
for (const pkgKey of packagesToRun) {
  const pkg = PACKAGES[pkgKey]
  let fileArgs = []
  if (!fullPackages.has(pkgKey)) {
    fileArgs = [...selected.get(pkgKey)]
      .sort()
      .map((abs) => path.relative(path.join(rootDir, pkg.dir), abs))
  }
  runCommand('pnpm', ['--filter', pkg.filter, 'exec', 'vitest', 'run', '--maxWorkers=4', ...fileArgs], `${pkgKey} 相关测试（${fullPackages.has(pkgKey) ? '整包' : `${fileArgs.length} 文件`}）`)
}

console.log(`\n✓ 增量测试全部通过，总耗时 ${((Date.now() - startedAt) / 1000).toFixed(1)}s`)
