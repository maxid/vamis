#!/usr/bin/env node
/**
 * 文档移动预览首屏体积回归门禁（读取 playground/dist 的生产构建）。
 *
 * 口径：preview-frame.html 直接引用的 script / modulepreload / stylesheet（含 fontawesome.css），
 * 再递归跟随 JS 里的静态 import；不计运行后按 schema 懒加载的渲染器/图表分块，也不计按需字体文件。
 *
 * 用法：
 *   pnpm preview:size              # 打印明细与总计，超出预算 exit 1
 *   pnpm preview:size -- --json    # 机器可读（验证规格 / CI 留档）
 *   node scripts/preview-size.mjs --dist path/to/playground/dist
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { PREVIEW_FRAME_WIDTH, pruneUnreachableMinWidth } from './preview-css-prune.mjs'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const asJson = argv.includes('--json')
const distArg = argv.indexOf('--dist')
const dist = path.resolve(repo, distArg >= 0 ? argv[distArg + 1] || '' : process.env.VAMIS_PREVIEW_DIST || 'playground/dist')

/**
 * 预算按 2026-12-24 优化后的实测值留约 9–12% 余量。
 * 优化前基线（同一口径）：raw 3,911,322 / gzip 997,308 / brotli ~764,000 / JS raw 2,497,027。
 * 2026-12-30：core 统一运行时外观引擎（RuntimeAppearanceConfig / applyRuntimeAppearance）进入共享 chunk，
 * 实测增量约 +2.75KB raw / +1KB gzip（原 raw 余量仅约 750B），raw 预算微调 2,200,000 → 2,205,000；
 * 2027-01-01：`tabs.toolbar` 看板工具栏与 `ButtonGroupSelect` 外观扩展（横向排布/去表单间距与伪线/appearance separated、text 文字点选与 segmented 滑块皮肤/窄屏换行）
 * 净增约 2.8KB raw CSS（选择器已精简，原 2,205,000 raw 预算余量仅 453B，实测合计 2,207,762，gzip/brotli/JS 均有余量），
 * 仅将 raw 预算按最小步进微调 2,205,000 → 2,208,000；gzip / brotli / jsRaw 三项预算保持不变（当前实测均有 7KB–48KB 余量）。
 * 2027-01-02：`segmented` 分段轨道高度对齐 `--control-h`（内边距 2px、内部按钮/滑块 calc(var(--control-h) - 4px)）与
 * `tabs.toolbar` 底对齐防撑开（align-items: flex-end、底间距 4px）净增约 80B raw CSS（精简轨道冗余 height 后实测合计 raw 2,208,020，
 * 超 2,208,000 预算仅 20B），仅将 raw 预算按最小步进微调 2,208,000 → 2,209,000；gzip / brotli / jsRaw 三项预算保持不变。
 * 2027-01-02：FormItem 错误提示与 description 共用容器盒模型 + 单份文字预算（非末项底距吸收、末项/末行项内预留 1 行）+ 错误态 focus 红光晕
 * （InputText/Number 红光晕落外层壳、DateRange 红框归外盒、addOn/unit 边色与嵌套非错误项复位）净增约 3.1KB raw CSS，
 * 实测合计 raw 2,211,140（JS 954,364 不变，gzip 513,518 / brotli 400,342 均有余量），仅将 raw 预算最小步进微调 2,209,000 → 2,212,000。
 */
export const PREVIEW_BUDGET = {
  raw: 2_212_000,
  gzip: 520_000,
  brotli: 410_000,
  jsRaw: 1_000_000,
}

function fail(message) {
  console.error(`[preview-size] ${message}`)
  process.exit(1)
}

function resolveAsset(href) {
  if (!href || /^(?:[a-z]+:)?\/\//i.test(href) || href.startsWith('data:')) return null
  const clean = decodeURIComponent(href.split('#')[0].split('?')[0])
  const rel = clean.replace(/^\/+/, '')
  const candidates = [path.join(dist, rel)]
  const assetsAt = rel.indexOf('assets/')
  if (assetsAt >= 0) candidates.push(path.join(dist, 'assets', rel.slice(assetsAt + 'assets/'.length)))
  candidates.push(path.join(dist, path.basename(rel)))
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))
  return match ? match[1] : ''
}

const htmlFile = path.join(dist, 'preview-frame.html')
if (!fs.existsSync(htmlFile)) fail(`找不到构建产物：${htmlFile}（先运行 pnpm build 或 pnpm --filter @maxid-open/vamis-playground build）`)
const html = fs.readFileSync(htmlFile, 'utf8')

const roots = []
for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
  const src = attr(match[0], 'src')
  if (src) roots.push(src)
}
for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
  const rel = attr(match[0], 'rel').toLowerCase()
  const href = attr(match[0], 'href')
  if (href && (rel.includes('stylesheet') || rel.includes('modulepreload'))) roots.push(href)
}

const files = []
const seen = new Set()
const queue = []
for (const href of roots) {
  const file = resolveAsset(href)
  if (!file) continue
  queue.push({ file, label: path.relative(dist, file).replace(/\\/g, '/') })
}

while (queue.length) {
  const item = queue.shift()
  if (seen.has(item.file)) continue
  seen.add(item.file)
  const buf = fs.readFileSync(item.file)
  const row = {
    file: item.label,
    raw: buf.length,
    gzip: zlib.gzipSync(buf, { level: 6 }).length,
    brotli: zlib.brotliCompressSync(buf).length,
  }
  files.push(row)
  if (!item.file.endsWith('.js')) continue
  const source = buf.toString('utf8')
  const importRe = /(?:from|import)\s*["'](\.\/[^"']+\.js)["']/g
  for (const match of source.matchAll(importRe)) {
    const next = path.resolve(path.dirname(item.file), match[1])
    if (fs.existsSync(next)) queue.push({ file: next, label: path.relative(dist, next).replace(/\\/g, '/') })
  }
}

files.sort((a, b) => b.raw - a.raw)
const totals = files.reduce(
  (sum, row) => ({
    raw: sum.raw + row.raw,
    gzip: sum.gzip + row.gzip,
    brotli: sum.brotli + row.brotli,
    jsRaw: sum.jsRaw + (row.file.endsWith('.js') ? row.raw : 0),
    cssRaw: sum.cssRaw + (row.file.endsWith('.css') ? row.raw : 0),
  }),
  { raw: 0, gzip: 0, brotli: 0, jsRaw: 0, cssRaw: 0 },
)

const violations = []
for (const key of ['raw', 'gzip', 'brotli', 'jsRaw']) {
  if (totals[key] > PREVIEW_BUDGET[key]) {
    violations.push(`${key} ${totals[key]} > 预算 ${PREVIEW_BUDGET[key]}`)
  }
}

// 预览 CSS 里不允许残留 min-width>375px 的不可达媒体块（防止哈希入口改名后裁剪插件失效）。
const previewCss = files.filter((row) => row.file.endsWith('.css'))
for (const row of previewCss) {
  const full = path.join(dist, row.file)
  if (!fs.existsSync(full)) continue
  const css = fs.readFileSync(full, 'utf8')
  if (!css.includes('.vamis-preview-page') && !css.includes('is-preview-frame')) continue
  const left = pruneUnreachableMinWidth(css, PREVIEW_FRAME_WIDTH)
  if (left.removedBlocks > 0) {
    violations.push(`${row.file} 仍含 ${left.removedBlocks} 个 min-width>${PREVIEW_FRAME_WIDTH}px 媒体块`)
  }
}

const report = { dist: path.relative(repo, dist) || '.', files, totals, budget: PREVIEW_BUDGET, violations, passed: violations.length === 0 }

if (asJson) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log('文档移动预览初始静态载荷（preview-frame.html 直接引用 + JS 静态 import）：')
  for (const row of files) {
    console.log(
      `  ${row.file.padEnd(72)} raw ${String(row.raw).padStart(9)}  gzip ${String(row.gzip).padStart(7)}  brotli ${String(row.brotli).padStart(7)}`,
    )
  }
  console.log(
    `  合计：raw ${totals.raw}（JS ${totals.jsRaw} / CSS ${totals.cssRaw}） gzip ${totals.gzip}  brotli ${totals.brotli}`,
  )
  console.log(`  预算：raw≤${PREVIEW_BUDGET.raw} gzip≤${PREVIEW_BUDGET.gzip} brotli≤${PREVIEW_BUDGET.brotli} JS≤${PREVIEW_BUDGET.jsRaw}`)
  if (violations.length) console.error(`体积回归失败：\n  - ${violations.join('\n  - ')}`)
  else console.log('体积回归通过。')
}

if (violations.length) process.exit(1)
