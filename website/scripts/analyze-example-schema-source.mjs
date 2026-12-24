#!/usr/bin/env node
/**
 * 分析脚本：以 Markdown 源文件 ```schema 围栏内容为准，定位 Vamis / Amis 组件示例差异。
 *
 * - 直接按源文件围栏解析（Vamis YAML 1.2 Core/JSON；Amis Play.jsx 语义去 raw: 前缀后 JSON5）；
 * - 不套用站点预览 scope 包装（page/form 壳是预览层生成，不属于源 schema 字段差异，scope 属性仅作附注）；
 * - 输出 docs/reports/2026-12-24-vamis-amis-example-schema-source-diff.md：
 *   每条差异给出源文件/标题行/schema 围栏起止行/scope/章节路径 + 逐字段差异内容。
 * - 只读源 Markdown；不修改任何源码、脚本或 schema 示例。
 *
 * 用法：
 *   node website/scripts/analyze-example-schema-source.mjs [--component table] [--page table.md] [--out path]
 */
import fs from 'node:fs'
import path from 'node:path'
import { analyzeSchemaSourceParity } from './lib/example-schema-source.mjs'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')

function arg(name, fallback = '') {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const filterComponent = arg('component')
const filterPage = arg('page')
const outFile = path.resolve(ROOT, arg('out', 'docs/reports/2026-12-24-vamis-amis-example-schema-source-diff.md'))

function escText(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/\|/g, '&#124;')
    .replace(/\r?\n/g, ' ')
}
function codeHtml(s) {
  return `<code>${escText(s)}</code>`
}
function truncate(s, max = 360) {
  if (s.length <= max) return s
  const head = Math.max(40, max - 70)
  return `${s.slice(0, head)}…${s.slice(-40)}（共 ${s.length} 字符）`
}
function fmtValue(val) {
  if (val === undefined) return '—'
  let s
  try {
    s = JSON.stringify(val)
  } catch {
    s = String(val)
  }
  if (s === undefined) s = String(val)
  return codeHtml(truncate(s))
}
function pairWindow(a, b) {
  const n = Math.min(a.length, b.length)
  let p = 0
  while (p < n && a[p] === b[p]) p++
  let s = 0
  while (s < n - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++
  const pre = a.slice(Math.max(0, p - 22), p)
  const suf = a.slice(a.length - s, Math.min(a.length, a.length - s + 22))
  const clip = (x) => (x.length > 110 ? `${x.slice(0, 80)}…${x.slice(-16)}` : x)
  return {
    a: `…${pre}【${clip(a.slice(p, a.length - s))}】${suf}…（原长 ${a.length}）`,
    v: `…${pre}【${clip(b.slice(p, b.length - s))}】${suf}…（原长 ${b.length}）`,
  }
}
function fmtDiffLine(d) {
  const p = codeHtml(d.path || '(根节点)')
  if (d.kind === 'value') {
    if (typeof d.amis === 'string' && typeof d.vamis === 'string' && d.amis.length + d.vamis.length > 220) {
      const w = pairWindow(d.amis, d.vamis)
      return `值不同 ${p}：Amis = ${codeHtml(w.a)}；Vamis = ${codeHtml(w.v)}`
    }
    return `值不同 ${p}：Amis = ${fmtValue(d.amis)}；Vamis = ${fmtValue(d.vamis)}`
  }
  if (d.kind === 'amis-extra') return `仅 Amis 有 ${p} = ${fmtValue(d.amis)}`
  if (d.kind === 'vamis-extra') return `仅 Vamis 有 ${p} = ${fmtValue(d.vamis)}`
  if (d.kind === 'brand') return `品牌差异 ${p}：Amis = ${fmtValue(d.amis)}；Vamis = ${fmtValue(d.vamis)}`
  if (d.kind === 'link') return `链接差异 ${p}：Amis = ${fmtValue(d.amis)}；Vamis = ${fmtValue(d.vamis)}`
  if (d.kind === 'brand+link') return `品牌+链接差异 ${p}：Amis = ${fmtValue(d.amis)}；Vamis = ${fmtValue(d.vamis)}`
  return `差异 ${p}：${escText(JSON.stringify(d))}`
}
function capabilityCell(row) {
  const hits = row.capabilityAudit?.hits || []
  if (!hits.length) return '—'
  const labels = hits.slice(0, 6).map((h) => {
    const kind = h.kind === 'prop' ? '属性' : h.kind === 'event' ? '事件' : '动作'
    const status = h.supported ? '支持' : '未在能力目录声明'
    const values = h.values?.length ? `（值域 ${h.values.join('/')}）` : ''
    return escText(`${h.ownerType}.${h.name} ${kind}：${status}${values}`)
  })
  if (hits.length > 6) labels.push(`等 ${hits.length} 项`)
  return labels.join('<br>')
}

function codeImpactCell(row) {
  const c = row.codeImpact || { label: '待确认', reason: '' }
  return c.label === '不需要' ? '不需要' : `${escText(c.label)}<br>${escText(c.reason)}`
}

function locVamis(p, item) {
  if (!item) return '—（Vamis 缺失）'
  return `\`website/src/components/${p.vRel}:${item.fenceStart}-${item.fenceEnd}\`<br>标题 L${item.headingLine}：${escText(item.pathText || '（无小节标题）')}<br>scope 属性：${escText(item.scope || '未写')}`
}
function locAmis(p, item) {
  if (!item) return '—'
  return `\`../amis/docs/zh-CN/components/${p.aRel}:${item.fenceStart}-${item.fenceEnd}\`<br>标题 L${item.headingLine}：${escText(item.pathText || '（无小节标题）')}<br>scope 属性：${escText(item.scope || '未写')}`
}
function exampleName(row) {
  if (row.v) {
    const base = row.v.pathText || '（无小节标题）'
    return row.v.samePathCount > 1 ? `${base}（第 ${row.v.ordinal} 个）` : base
  }
  const base = row.a.pathText || '（无小节标题）'
  return row.a.samePathCount > 1 ? `${base}（第 ${row.a.ordinal} 个）` : base
}
function diffCell(row) {
  const parts = []
  for (const n of row.notes || []) parts.push(escText(n))
  for (const d of row.real || []) parts.push(fmtDiffLine(d))
  if (row.allowed?.length) parts.push(escText(`（另有 ${row.allowed.length} 条品牌/链接/CDN 差异，按口径忽略）`))
  return parts.length ? parts.join('<br>') : '—'
}
function vamisLink(p, anchor) {
  if (!p.vRel) return null
  let rel = p.vRel.replace(/\.md$/, '')
  if (rel === 'form/index') rel = 'form'
  else if (rel === 'index') rel = ''
  return `http://localhost:5173/components${rel ? `/${rel}` : ''}${anchor ? `#${encodeURIComponent(anchor)}` : ''}`
}
function amisLink(p, anchor) {
  if (!p.aRoute) return null
  return `http://localhost:8888${p.aRoute}?page=1${anchor ? `#${encodeURIComponent(anchor)}` : ''}`
}

const result = await analyzeSchemaSourceParity()

const filteredPages = result.pages
  .map((p) => ({
    ...p,
    rows: p.rows.filter((r) => {
      if (filterPage && p.vRel !== filterPage && p.aRel !== filterPage) return false
      if (filterComponent) {
        const q = filterComponent.replace(/\.md$/, '')
        const ok = p.key === `${q}.md` || p.key.replace(/\.md$/, '') === q || p.key.startsWith(`${q}/`)
        if (!ok) return false
      }
      return true
    }),
  }))
  .filter((p) => p.rows.length)

const lines = []
lines.push('# Vamis × Amis 组件文档示例 Markdown 源文件 schema 差异定位分析')
lines.push('')
lines.push('> 日期：2026-12-24  ')
lines.push('> 分析脚本：`website/scripts/analyze-example-schema-source.mjs`（只读源 Markdown；不修改 schema/源码）  ')
lines.push('> 口径：直接比较 Markdown 源文件 ```schema 围栏解析后的 schema 内容；不套用站点预览 scope 包装，scope 属性差异仅作附注。')
lines.push('')
lines.push('## 1. 分析口径（脚本如何核对）')
lines.push('')
lines.push('- **数据来源**：本地 Markdown 源文件 `website/src/components/**/*.md` 与 `../amis/docs/zh-CN/components/**/*.md`；**不调用站点 API、DOM 或预览包装逻辑**。')
lines.push('- **比较对象**：` ```schema ` 围栏原文解析后的对象（Vamis 按 YAML 1.2 Core / 严格 JSON；Amis 按 Play.jsx 语义：先剥离 `raw:` 前缀，JSON5/JS 字面量）。')
lines.push('- **不套 scope 包装**：站点预览自动生成的 `{type:"page", body:...}` / 表单模板只是预览壳，不是围栏里写的 schema；`scope="body"` 等属性差异只在附注中记录，不产生 `body.type` 等伪字段差异。')
lines.push('- **位置**：每条差异给出源文件路径、标题行号、schema 围栏起止行号、章节标题锚点。')
lines.push('- **比较**：品牌字眼与链接/CDN 地址差异均忽略（不参与差异计数，也不列入待对齐）；链接例：Amis `http://www.baidu.com` / Vamis `https://example.com/vamis` 忽略。')
lines.push('- **CDN 口径**：Amis 源里的百度 CDN 链接可保留，不要求为对齐而改动；因百度链接可能随时间失效，后续可另行迁移到自有链接（不属于本次 schema 对齐验收）。')
lines.push('')
lines.push('## 2. 统计')
lines.push('')
const t = result.totals
const isOptRow = (r) => !!r.vamisOptimization
const fixRows = filteredPages.flatMap((p) => p.rows.filter((r) => !isOptRow(r) && (r.status === 'a-only' || (r.status === 'paired' && r.conclusion === '存在其他差异'))).map((r) => ({ p, r })))
const optRows = filteredPages.flatMap((p) => p.rows.filter((r) => isOptRow(r)).map((r) => ({ p, r })))
const globalOptCount = result.pages.flatMap((p) => p.rows).filter(isOptRow).length
const blRows = filteredPages.flatMap((p) => p.rows.filter((r) => r.status === 'paired' && r.conclusion === '仅品牌与链接差异').map((r) => ({ p, r })))
const sameRows = filteredPages.flatMap((p) => p.rows.filter((r) => r.status === 'paired' && r.conclusion === '一致').map((r) => ({ p, r })))
const vOnlyRows = filteredPages.flatMap((p) => p.rows.filter((r) => r.status === 'v-only').map((r) => ({ p, r })))
lines.push(`- 组件文档：Vamis **${t.vPages}** 个有示例页 / **${t.vExamples}** 个示例；Amis 路由 **${t.aPages}** 个有示例页 / **${t.aExamples}** 个示例。`)
lines.push(`- 当前筛选输出：${filterComponent ? `component=${filterComponent}，` : ''}${filterPage ? `page=${filterPage}，` : ''}待对齐（存在其他差异）**${fixRows.length}** 行；Vamis 能力优化（保留）**${optRows.length}** 行；已忽略的品牌/链接/CDN 差异 **${blRows.length}** 行；一致 **${sameRows.length}** 行；Vamis 独有 **${vOnlyRows.length}** 行（不列入待对齐）。`)
lines.push(`- 全量（未筛选）：配对 **${t.paired}**，一致 **${t.same}**，已忽略的品牌/链接/CDN 差异 **${t.brandLink}**，Vamis 能力优化（保留）**${globalOptCount}**，待对齐/其他差异（配对 + 单侧）**${t.otherRows - globalOptCount}**（其中配对内 ${t.otherPaired - globalOptCount}、Vamis 独有 ${t.vOnly}、Amis 独有 ${t.aOnly}）。`)
lines.push(`- 围栏 scope 属性不同的行 **${t.scopeDiffRows}**（仅作附注，不影响 schema 内容比较）。`)
const ci = { required: 0, review: 0, none: 0 }
for (const { r } of fixRows) ci[r.codeImpact?.level || 'none'] = (ci[r.codeImpact?.level || 'none'] || 0) + 1
lines.push(`- 待对齐行配套代码判断：**需配套组件代码 ${ci.required}** 行；**待确认 ${ci.review}** 行；**仅改 schema 无需代码 ${ci.none}** 行。`)
const capHitsRows = fixRows.filter(({ r }) => (r.capabilityAudit?.hits?.length || 0) > 0).length
const capUnsupported = fixRows.reduce((n, { r }) => n + (r.capabilityAudit?.unsupported?.length || 0), 0)
const catInfo = result.capabilityCatalog || {}
lines.push(`- 能力扫描辅助（基于 Vamis 源码能力目录 TYPE_CATALOGS：${catInfo.typeCount || 0} 个 type / ${catInfo.propCount || 0} 属性 / ${catInfo.eventCount || 0} 事件 / ${catInfo.actionCount || 0} 动作）：待对齐行 **${capHitsRows}** 行命中属性/事件/行为（动作），**${capUnsupported}** 处属性/事件未在目录声明（自动标“待确认/需核对”）。`)
lines.push(`- 待对齐差异条目：值不同 ${t.diffEntries.value}；仅 Amis 有 ${t.diffEntries['amis-extra']}；仅 Vamis 有 ${t.diffEntries['vamis-extra']}。（已忽略品牌/链接/CDN 差异 ${t.diffEntries.brand + t.diffEntries.link} 条，不计入统计与验收。）`)
if (t.parseIssues.length) {
  lines.push('- 解析异常：')
  const seen = new Set()
  for (const pi of t.parseIssues) {
    const key = `${pi.page}|${pi.section}|${pi.side}|${pi.error}`
    if (seen.has(key)) continue
    seen.add(key)
    lines.push(`  - ${escText(pi.page)} › ${escText(pi.section || '（无小节标题）')}：${escText(pi.side)} — ${codeHtml(pi.error)}`)
  }
} else {
  lines.push('- 解析异常：无。')
}
lines.push('')
lines.push('## 3. 待对齐差异定位与内容（存在其他差异 + Amis 独有）')
lines.push('')
lines.push('> 每行给出可直接修改的 Vamis 源文件/行号与对照 Amis 源文件/行号；差异内容只列品牌/链接/CDN 之外的待对齐字段。链接与 CDN 差异一律忽略，不列入本表。')
lines.push('')
lines.push('| 分类 / 组件 | 示例名称 | Vamis 源位置 | Amis 源位置 | 结论 | 配套代码判断 | 能力扫描（属性/事件/行为） | 差异内容（Amis ↔ Vamis） |')
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |')
for (const { p, r } of fixRows) {
  lines.push(
    `| ${escText(p.group)} / ${escText(p.title)} | ${escText(exampleName(r))} | ${locVamis(p, r.v)} | ${locAmis(p, r.a)} | ${r.status === 'a-only' ? 'Amis 独有（Vamis 缺失）' : r.conclusion} | ${codeImpactCell(r)} | ${capabilityCell(r)} | ${diffCell(r)} |`,
  )
}
lines.push('')
if (filterComponent || filterPage) {
  lines.push(`> 本次运行带筛选（${filterComponent || filterPage}），上表仅含筛选范围内行；全站统计见 §2。`)
  lines.push('')
}
lines.push('## 4. 已忽略的品牌 / 链接 / CDN 差异说明')
lines.push('')
lines.push(`- 按当前口径忽略的品牌/链接/CDN 差异行：**${blRows.length}** 行（不列入待对齐，不参与验证）。`)
lines.push('- 例：`content` 等字段中 Amis `http://www.baidu.com` ↔ Vamis `https://example.com/vamis` 这类链接地址差异直接忽略。')
lines.push('- CDN 差异可保留 Amis 的百度 CDN 链接；因百度链接可能随时间失效，建议后续另行迁移到自有链接，本次不作为 schema 差异处理。')
lines.push('')
lines.push('### 4.1 Vamis 能力优化（保留，不计待对齐 / 无需配套代码）')
lines.push('')
lines.push('> 能力目录只做辅助证据；明确标注为 Vamis 有意优化的扩展/演示差异列入本表，不要求向 Amis 对齐。')
lines.push('')
if (!optRows.length) lines.push('- 当前筛选范围内无。')
else {
  lines.push('| 分类 / 组件 | 示例名称 | Vamis 源位置 | Amis 源位置 | 能力依据 | 保留原因 | 差异内容（说明） |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- |')
  for (const { p, r } of optRows) {
    const opt = r.vamisOptimization
    lines.push(
      `| ${escText(p.group)} / ${escText(p.title)} | ${escText(exampleName(r))} | ${locVamis(p, r.v)} | ${locAmis(p, r.a)} | ${escText(opt.capability || capabilityCell(r))} | ${escText(opt.reason)} | ${diffCell(r)} |`,
    )
  }
}
lines.push('')
lines.push('## 5. 逐组件统计（存在其他差异 / Amis 独有）')
lines.push('')
lines.push('| 分类 | 组件/页面 | 待对齐行数 | 仅品牌与链接差异 | 一致 |')
lines.push('| --- | --- | ---: | ---: | ---: |')
for (const p of filteredPages) {
  const fx = p.rows.filter((r) => !isOptRow(r) && (r.status === 'a-only' || (r.status === 'paired' && r.conclusion === '存在其他差异'))).length
  const bl = p.rows.filter((r) => r.status === 'paired' && r.conclusion === '仅品牌与链接差异').length
  const sm = p.rows.filter((r) => r.status === 'paired' && r.conclusion === '一致').length
  if (!fx && !bl && !sm) continue
  lines.push(`| ${escText(p.group)} | ${escText(p.title)} | ${fx} | ${bl} | ${sm} |`)
}

lines.push('')
lines.push('## 6. 需配套组件代码 / 待确认清单（后续同步调整标识）')
lines.push('')
const codeRequired = fixRows.filter(({ r }) => r.codeImpact?.level === 'required')
const codeReview = fixRows.filter(({ r }) => r.codeImpact?.level === 'review')
if (!codeRequired.length && !codeReview.length) lines.push('- 当前筛选范围内无。')
else {
  lines.push('> 标识规则基于当前源码能力快照（website/scripts/lib/example-schema-source.mjs 的 CODE_IMPACT_RULES）；修改组件实现后请同步复核并更新标识。')
  lines.push('')
  lines.push('| 分类 / 组件 | 示例名称 | Vamis 源位置 | Amis 源位置 | 判断 | 原因 |')
  lines.push('| --- | --- | --- | --- | --- | --- |')
  for (const { p, r } of [...codeRequired, ...codeReview]) {
    lines.push(
      `| ${escText(p.group)} / ${escText(p.title)} | ${escText(exampleName(r))} | ${locVamis(p, r.v)} | ${locAmis(p, r.a)} | ${escText(r.codeImpact.label)} | ${escText(r.codeImpact.reason)} |`,
    )
  }
}
lines.push('')

fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, lines.join('\n'), 'utf8')

// 简短 stdout 摘要
const focus = filteredPages.flatMap((p) => p.rows.filter((r) => r && (r.v || r.a)).map((r) => ({ p, r })))
console.log(JSON.stringify({
  output: path.relative(ROOT, outFile),
  filter: { component: filterComponent || null, page: filterPage || null },
  stats: {
    vPages: t.vPages, vExamples: t.vExamples, aPages: t.aPages, aExamples: t.aExamples,
    paired: t.paired, same: t.same, brandLink: t.brandLink, otherRows: t.otherRows, otherPaired: t.otherPaired, vOnly: t.vOnly, aOnly: t.aOnly,
    parseIssues: t.parseIssues.length,
  },
  outputRows: { fixCandidates: fixRows.length, vamisOptimization: optRows.length, brandLink: blRows.length, same: sameRows.length, vOnly: vOnlyRows.length },
  codeImpact: ci,
  capabilityCatalog: result.capabilityCatalog,
}, null, 2))
