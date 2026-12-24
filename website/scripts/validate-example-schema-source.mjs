#!/usr/bin/env node
/**
 * 验证脚本：以 Markdown 源文件 ```schema 围栏内容为准，验证 Vamis / Amis 组件文档示例是否对齐。
 *
 * 直接解析并比较源文件围栏 schema（不套站点预览 scope 包装，scope 差异仅记录）；
 * 品牌字眼与链接/CDN 差异一律忽略（Amis 百度 CDN 链接可保留，后续可迁自有链接）；
 * 只校验 schema 字段/结构/类型/默认值/表达式/事件动作等真实差异。
 * 同时输出每个失败项的「配套组件代码变更判断」（由 lib/example-schema-source.mjs 的 CODE_IMPACT_RULES 判定）。
 *
 * 用法：
 *   node website/scripts/validate-example-schema-source.mjs [--component table] [--page table.md] [--example 固定像素] [--verbose] [--exclude-code-required]
 * --exclude-code-required：跳过标记为“需配套组件代码”的行（只验收仅改 schema 可完成的部分）。
 * 退出码：0 = 所选范围内无“存在其他差异”行；1 = 仍有差异；2 = 参数/解析失败。
 */
import { analyzeSchemaSourceParity, filterPages } from './lib/example-schema-source.mjs'

function arg(name) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : ''
}
const component = arg('component')
const page = arg('page')
const example = arg('example')
const quiet = process.argv.includes('--quiet')
const verbose = process.argv.includes('--verbose')
const excludeCodeRequired = process.argv.includes('--exclude-code-required')

try {
  const result = await analyzeSchemaSourceParity({ linkPolicy: 'allow-links' })
  if (component || page) {
    result.pages = filterPages(result, { component, page, example }).pages
  } else if (example) {
    result.pages = filterPages(result, { example }).pages
  }
  const failRows = []
  const skippedCodeRows = []
  let allRows = 0
  for (const p of result.pages) {
    for (const r of p.rows) {
      if (r.status === 'v-only') continue
      allRows++
      // 验证目标：已配对“存在其他差异”或 Amis 独有；品牌/链接/CDN 与 Vamis 能力优化差异忽略，不计失败
      const bad = !r.vamisOptimization && (r.status === 'a-only' || (r.status === 'paired' && r.conclusion === '存在其他差异'))
      if (!bad) continue
      if (excludeCodeRequired && r.codeImpact?.level === 'required') skippedCodeRows.push({ p, r })
      else failRows.push({ p, r })
    }
  }
  const parseIssueCount = result.pages
    .flatMap((p) => p.rows)
    .filter((r) => (r.notes || []).some((n) => n.includes('解析失败')))
    .length
  if (verbose) {
    for (const { p, r } of failRows) {
      const where = p.vRel || p.aRel
      const name = (r.v || r.a)?.pathText || '（无小节标题）'
      const details = []
      if (r.codeImpact) details.push(`配套代码:${r.codeImpact.label}(${r.codeImpact.reason})`)
      for (const n of r.notes || []) details.push(n)
      for (const d of (r.real || []).slice(0, 12)) details.push(`${d.kind}:${d.path || '(root)'}`)
      if (r.allowed?.length) details.push(`已忽略品牌/链接/CDN差异 ${r.allowed.length} 条`)
      const vloc = r.v ? `website/src/components/${p.vRel}:${r.v.fenceStart}-${r.v.fenceEnd}` : '—'
      const aloc = r.a ? `../amis/docs/zh-CN/components/${p.aRel}:${r.a.fenceStart}-${r.a.fenceEnd}` : '—'
      console.log(`- ${vloc} ↔ ${aloc} | ${where} › ${name} [${r.status === 'a-only' ? 'Amis 独有' : r.conclusion}] ${details.join('；')}`)
      if (failRows.length > 40) break
    }
  }
  if (!quiet) {
    console.log(JSON.stringify({
      scope: { component: component || null, page: page || null, example: example || null, policy: 'ignore brand+links (CDN included)' },
      rowsChecked: allRows,
      failures: failRows.length,
      skippedCodeRequired: skippedCodeRows.length,
      failureBreakdown: {
        otherPaired: failRows.filter((x) => x.r.status === 'paired' && x.r.conclusion === '存在其他差异').length,
        amisOnly: failRows.filter((x) => x.r.status === 'a-only').length,
      },
      failureCodeImpact: {
        required: failRows.filter((x) => x.r.codeImpact?.level === 'required').length,
        review: failRows.filter((x) => x.r.codeImpact?.level === 'review').length,
        none: failRows.filter((x) => x.r.codeImpact?.level !== 'required' && x.r.codeImpact?.level !== 'review').length,
      },
      allowedBrandOrLinkRows: result.pages.reduce((n, p) => n + p.rows.filter((r) => r.status === 'paired' && r.conclusion === '仅品牌与链接差异').length, 0),
      vamisOptimizationRows: result.pages.reduce((n, p) => n + p.rows.filter((r) => !!r.vamisOptimization).length, 0),
      parseIssues: parseIssueCount,
    }, null, 2))
  }
  if (failRows.length > 0) {
    if (verbose && failRows.length > 40) console.log(`... 还有 ${failRows.length - 40} 条失败行（详见 analyze-example-schema-source.mjs 输出）`)
    process.exitCode = 1
  }
} catch (e) {
  console.error(e?.stack || e)
  process.exitCode = 2
}
