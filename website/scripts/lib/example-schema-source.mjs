/**
 * 组件文档示例「Markdown 源文件 schema」核对公共库。
 *
 * 分析口径：
 * 1. 直接读取并解析 Markdown 源文件中 ```schema 围栏的 YAML/JSON 内容后逐字段比较；
 *    不套用站点预览 scope 包装（page/form 预览壳不算 schema 内容，scope 属性仅作附注）；
 * 2. 同时记录源文件路径、标题行、schema 围栏起止行号，便于定位到“位置”；
 * 3. 输出逐条差异（字段路径 + Amis/Vamis 值），供 kanban-master 修改 schema 内容。
 *
 * 不修改任何源码或示例，只读解析 website/src/components 与 ../amis/docs/zh-CN/components。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(LIB_DIR, '../../..')
export const AMIS = path.resolve(ROOT, '../amis')
const reqVamis = createRequire(path.join(ROOT, 'packages/vamis-core/package.json'))
const YAML = reqVamis('yaml')

function walk(dir, pred, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(p, pred, out)
    else if (pred(p)) out.push(p)
  }
  return out
}

function slugVamis(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5_a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
function slugAmis(text) {
  // marked 传给 renderer.heading 的 text 已 HTML 转义：& → &amp; 等，随后才做 slug。
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return escaped.toLowerCase().replace(/[^\u4e00-\u9fa5_a-zA-Z0-9]+/g, '-')
}
function stripMdInline(s) {
  return s
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[^>]+>/g, '')
    .replace(/[*_~]+/g, '')
    .trim()
}
/**
 * playground render.ts 的 vamis-heading-anchors 挂在 inline 之后、text_join 之前，
 * headingText 只保留 text / code_inline；此时转义与实体仍是 text_special（被丢弃）。
 */
function liveVamisHeadingText(raw) {
  const dropped = raw
    .replace(/\\./g, '')
    .replace(/&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g, '')
  return stripMdInline(dropped)
}

function extractDoc(file, site) {
  let raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  // 注释里的围栏不渲染；保留换行以维持真实行号
  raw = raw.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
  const lines = raw.split('\n')
  let start = 0
  let frontmatter = ''
  if (lines[0] === '---') {
    let end = -1
    for (let j = 1; j < lines.length; j++) {
      if (lines[j].trim() === '---') {
        end = j
        break
      }
    }
    if (end >= 0) {
      frontmatter = lines.slice(1, end).join('\n')
      start = end + 1
    }
  }
  const seen = new Map()
  let h1 = ''
  const stack = []
  const headings = []
  const examples = []
  const closeRe = (ticks) => new RegExp('^\\s{0,3}' + ticks + '(?:\\s.*)?$')
  let i = start
  while (i < lines.length) {
    const line = lines[i]
    const fence = line.match(/^\s{0,3}(`{3,})(.*)$/)
    if (fence) {
      const ticks = fence[1]
      const info = fence[2].trim()
      const fenceStart = i + 1
      const close = closeRe(ticks)
      i++
      const buf = []
      while (i < lines.length && !close.test(lines[i])) {
        buf.push(lines[i])
        i++
      }
      const fenceEnd = i < lines.length ? i + 1 : i
      i++
      if (/^schema(?=$|[\s:])/.test(info)) {
        const meta = info.replace(/^schema/, '')
        const scope = (meta.match(/scope\s*=\s*["']?([^"'\s]+)/) || [])[1] || ''
        const last = stack.length ? stack[stack.length - 1] : null
        examples.push({
          code: buf.join('\n').trim(),
          meta,
          scope,
          pathText: stack.map((s) => s.text).join(' > '),
          section: last?.text || '',
          headingLine: last?.line || 0,
          fenceStart,
          fenceEnd,
          stackSnapshot: stack.map((s) => ({
            level: s.level,
            slug: s.slug,
            anchor: s.anchor,
            text: s.text,
            line: s.line,
          })),
          anchor: '',
        })
      }
      continue
    }
    const hm = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (hm) {
      const level = hm[1].length
      const text = stripMdInline(hm[2])
      if (level === 1 && !h1) h1 = text
      if (level >= 2) {
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop()
        let slug = slugAmis(text)
        let anchor = slug
        if (site === 'vamis') {
          const base = slugVamis(liveVamisHeadingText(hm[2])) || 'section'
          const n = (seen.get(base) || 0) + 1
          seen.set(base, n)
          slug = base
          anchor = n === 1 ? base : `${base}-${n}`
        }
        const node = { level, text, slug, anchor, line: i + 1 }
        stack.push(node)
        headings.push(node)
      }
      i++
      continue
    }
    i++
  }
  // 计算示例锚点
  if (site === 'amis') {
    const counts = new Map()
    for (const h of headings) counts.set(h.slug, (counts.get(h.slug) || 0) + 1)
    for (const ex of examples) {
      const st = ex.stackSnapshot || []
      let chosen = ''
      for (let j = st.length - 1; j >= 0; j--) {
        if ((counts.get(st[j].slug) || 0) <= 1) {
          chosen = st[j].slug
          break
        }
      }
      if (!chosen && st.length) chosen = st[st.length - 1].slug
      ex.anchor = chosen
    }
  } else {
    for (const ex of examples) {
      const st = ex.stackSnapshot || []
      let chosen = ''
      for (let j = st.length - 1; j >= 0; j--) {
        if (st[j].level >= 2 && st[j].level <= 4) {
          chosen = st[j].anchor
          break
        }
      }
      ex.anchor = chosen
    }
  }
  for (const ex of examples) delete ex.stackSnapshot
  const byPath = new Map()
  for (const ex of examples) {
    if (!byPath.has(ex.pathText)) byPath.set(ex.pathText, [])
    byPath.get(ex.pathText).push(ex)
  }
  for (const arr of byPath.values()) {
    arr.forEach((ex, idx) => {
      ex.ordinal = idx + 1
      ex.samePathCount = arr.length
    })
  }
  const fmTitle = (frontmatter.match(/^title:\s*(.+)$/m) || [])[1]?.trim() || ''
  return { title: fmTitle || h1, h1, examples }
}

function evalJsLike(text) {
  return Function(`"use strict"; return (${text})`)()
}
function parseVamis(code) {
  const t = code.trim()
  let strictError = null
  let value = null
  if (t.startsWith('{') || t.startsWith('[')) {
    try {
      value = JSON.parse(t)
    } catch (e) {
      strictError = e.message
      try {
        value = evalJsLike(t.replace(/,\s*([}\]])/g, '$1').replace(/,\s*$/, ''))
      } catch {
        value = null
      }
    }
  } else {
    try {
      value = YAML.parse(t, { schema: 'core', version: '1.2' })
    } catch (e) {
      strictError = e.message
    }
  }
  return { value, strictError }
}
function parseAmis(code) {
  const t = code.replace(/('|")raw:/g, '$1')
  let strictError = null
  let value = null
  try {
    value = evalJsLike(t)
  } catch (e) {
    strictError = e.message
    try {
      value = evalJsLike(t.replace(/,\s*([}\]])/g, '$1').replace(/,\s*$/, ''))
    } catch {
      value = null
    }
  }
  return { value, strictError }
}

// -------- 差异比较（品牌/链接白名单可配置） --------
function normBrand(s) {
  return s
    .replace(/vamis/gi, 'amis')
    .replace(/AMIS/g, 'amis')
    .replace(/\bAmis\b/g, 'amis')
    .replace(/\baisuda\b/gi, 'amis')
    .replace(/\bfex\b/gi, 'amis')
}
function maskLinks(s) {
  let out = s.replace(/https?:\/\/[^\s"'<>)\]}]+/g, '<URL>')
  out = out.replace(/(\]\()\s*[^)\s]+(\s*\))/g, '$1<URL>$2')
  out = out.replace(/(\b(?:href|src)\s*=\s*["'])[^"']*(["'])/gi, '$1<URL>$2')
  return out
}
function maskBrandEmail(s) {
  return normBrand(s).replace(/(?:amis|vamis)@(?:example\.com|baidu\.com)/gi, 'amis@brand-mail')
}
const LINK_KEY = /(?:link|href|url|src|image|poster|avatar|redirect)$/i
const NAV_LINK_KEY = /^(?:link|href|url)$/i
function isLinkKey(key) {
  return LINK_KEY.test(key)
}
function stripRaw(s) {
  return s.replace(/^raw:/, '')
}
function isLinkLike(s) {
  return /^(https?:\/\/|\/|\.\.?\/|#|mailto:|tel:|data:image\/)/.test(s.trim())
}
function isUrlLike(s) {
  return /^(https?:\/\/|\/|\.\.?\/)/.test(s.trim())
}

export const ALLOWED_KINDS = new Set(['brand', 'link', 'brand+link'])

function compareValues(a, v, key, p, diffs, allowLinks = true) {
  if (a === v) return
  if (typeof a === 'string' && typeof v === 'string') {
    if (normBrand(a) === normBrand(v)) {
      diffs.push({ kind: 'brand', path: p, amis: a, vamis: v })
      return
    }
    if (maskBrandEmail(a) === maskBrandEmail(v)) {
      diffs.push({ kind: 'brand', path: p, amis: a, vamis: v })
      return
    }
    if (allowLinks) {
      const ma = maskLinks(normBrand(a))
      const mv = maskLinks(normBrand(v))
      if (ma === mv) {
        const brandPart = maskLinks(a) !== maskLinks(v) && ma === mv
        diffs.push({ kind: brandPart ? 'brand+link' : 'link', path: p, amis: a, vamis: v })
        return
      }
      const ua = stripRaw(a)
      const uv = stripRaw(v)
      if (isLinkKey(key)) {
        if (NAV_LINK_KEY.test(key)) {
          if (isLinkLike(ua) || isLinkLike(uv) || (!ua.trim() && !uv.trim())) {
            diffs.push({ kind: 'link', path: p, amis: a, vamis: v })
            return
          }
        } else if (isLinkLike(ua) && isLinkLike(uv)) {
          diffs.push({ kind: 'link', path: p, amis: a, vamis: v })
          return
        }
      }
      if (/api$/i.test(key) && isUrlLike(ua) && isUrlLike(uv)) {
        diffs.push({ kind: 'link', path: p, amis: a, vamis: v })
        return
      }
    }
    diffs.push({ kind: 'value', path: p, amis: a, vamis: v })
    return
  }
  if (Array.isArray(a) && Array.isArray(v)) {
    const n = Math.min(a.length, v.length)
    for (let i = 0; i < n; i++) compareValues(a[i], v[i], key, `${p}[${i}]`, diffs, allowLinks)
    for (let i = n; i < a.length; i++) diffs.push({ kind: 'amis-extra', path: `${p}[${i}]`, amis: a[i] })
    for (let i = n; i < v.length; i++) diffs.push({ kind: 'vamis-extra', path: `${p}[${i}]`, vamis: v[i] })
    return
  }
  if (a && v && typeof a === 'object' && typeof v === 'object' && !Array.isArray(a) && !Array.isArray(v)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(v)])
    for (const k of keys) {
      const np = p ? `${p}.${k}` : k
      if (!(k in a)) {
        diffs.push({ kind: 'vamis-extra', path: np, vamis: v[k] })
        continue
      }
      if (!(k in v)) {
        diffs.push({ kind: 'amis-extra', path: np, amis: a[k] })
        continue
      }
      compareValues(a[k], v[k], k, np, diffs, allowLinks)
    }
    return
  }
  diffs.push({ kind: 'value', path: p, amis: a, vamis: v })
}

function headingNorm(s) {
  return normBrand(s)
    .toLowerCase()
    .replace(/[\s`*_~，,。.、:：;；!！?？()（）\[\]【】"'“”‘’<>&/\-]+/g, '')
}
function headingRelated(va, aa) {
  const vh = headingNorm(va)
  const ah = headingNorm(aa)
  if (!vh && !ah) return true
  if (!vh || !ah) return false
  if (vh === ah) return true
  const vlast = headingNorm(va.split(' > ').at(-1))
  const alast = headingNorm(aa.split(' > ').at(-1))
  if (vlast === alast || vlast.includes(alast) || alast.includes(vlast)) return true
  const vfull = headingNorm(va.split(' > ').join('>'))
  const afull = headingNorm(aa.split(' > ').join('>'))
  return vfull.includes(afull) || afull.includes(vfull)
}
function flattenTokens(x, p, map) {
  if (x && typeof x === 'object') {
    if (Array.isArray(x)) x.forEach((it, i) => flattenTokens(it, `${p}[${i}]`, map))
    else for (const [k, val] of Object.entries(x)) flattenTokens(val, p ? `${p}.${k}` : k, map)
  } else {
    let norm = x
    if (typeof x === 'string') norm = maskBrandEmail(maskLinks(normBrand(x)))
    map.set(p, JSON.stringify(norm))
  }
}
function valueSimilarity(a, v) {
  const ma = new Map()
  const mv = new Map()
  flattenTokens(a, '', ma)
  flattenTokens(v, '', mv)
  let same = 0
  for (const [k, val] of ma) if (mv.has(k) && mv.get(k) === val) same++
  return (2 * same) / ((ma.size + mv.size) || 1)
}

// -------- 加载站点页面与路由 --------
async function loadPages() {
  const vDir = path.join(ROOT, 'website/src/components')
  const aDocsDir = path.join(AMIS, 'docs/zh-CN/components')
  const vFiles = walk(vDir, (p) => p.endsWith('.md'))
  const aFiles = walk(aDocsDir, (p) => p.endsWith('.md'))
  const vMeta = new Map()
  let navOrder = 0
  try {
    const navMod = await import(new URL('../../nav.mjs', import.meta.url).href)
    const walkNav = (items, group) => {
      for (const item of items || []) {
        if (item.items) {
          walkNav(item.items, item.text)
          continue
        }
        if (!item.link || !item.link.startsWith('/components')) continue
        let rel = item.link.split('#')[0].replace(/^\/components\/?/, '').replace(/\/$/, '')
        if (!rel) rel = 'index'
        else if (rel === 'form') rel = 'form/index'
        rel = `${rel}.md`
        vMeta.set(rel, { group: group || '组件介绍', title: item.text, order: navOrder++ })
      }
    }
    walkNav(navMod.componentNav, '')
  } catch {
    /* title 回退 */
  }

  const componentsTsx = fs.readFileSync(path.join(AMIS, 'examples/components/Components.tsx'), 'utf8')
  const amisRoutes = []
  for (const m of componentsTsx.matchAll(
    /path:\s*'(\/zh-CN\/components\/[^']+)'[\s\S]*?import\(\s*'\.\.\/\.\.\/docs\/zh-CN\/components\/([^']+?\.md)'\s*\)/g,
  )) {
    amisRoutes.push({ routePath: m[1], fileRel: m[2] })
  }
  const aFileRoute = new Map(amisRoutes.map((r) => [r.fileRel, r.routePath]))
  const vPages = new Map()
  for (const f of vFiles) {
    const rel = path.relative(vDir, f).replace(/\\/g, '/')
    vPages.set(rel, { rel, file: f, rawDoc: extractDoc(f, 'vamis') })
  }
  const aPages = new Map()
  for (const [fileRel, routePath] of aFileRoute) {
    const f = path.join(aDocsDir, fileRel)
    if (!fs.existsSync(f)) continue
    aPages.set(fileRel, { rel: fileRel, file: f, routePath, rawDoc: extractDoc(f, 'amis') })
  }
  const PAGE_ALIAS = { 'tooltip.md': 'tooltip-wrapper.md' }
  const entries = []
  for (const [vRel, vp] of vPages) {
    let aRel = PAGE_ALIAS[vRel] || vRel
    if (!aPages.has(aRel)) aRel = null
    entries.push({ vRel, aRel })
  }
  for (const aRel of aPages.keys()) {
    if (entries.some((e) => e.aRel === aRel)) continue
    entries.push({ vRel: null, aRel })
  }
  entries.sort((x, y) => {
    const ox = x.vRel && vMeta.has(x.vRel) ? vMeta.get(x.vRel).order : 100000
    const oy = y.vRel && vMeta.has(y.vRel) ? vMeta.get(y.vRel).order : 100000
    return ox - oy || String(x.vRel || x.aRel).localeCompare(String(y.vRel || y.aRel))
  })
  return { vPages, aPages, entries, vMeta, pageAlias: PAGE_ALIAS }
}

function prepareItems(site, doc) {
  const parse = site === 'vamis' ? parseVamis : parseAmis
  return doc.examples.map((ex, idx) => {
    const parsed = parse(ex.code)
    // 以 Markdown 源文件围栏内容为准，不套站点预览 scope 包装。
    const liveValue = parsed.value
    return {
      ...ex,
      idx,
      site,
      rawValue: parsed.value,
      liveValue,
      strictError: parsed.strictError,
    }
  })
}

/**
 * 运行完整 live-schema 对比。
 * @param {{linkPolicy?: 'allow-links'|'strict'}} opts
 */

// -------- 组件属性 / 事件 / 行为（动作）能力目录 --------
let capabilityCache
function loadCapabilityCatalog() {
  if (capabilityCache !== undefined) return capabilityCache
  try {
    const ts = reqVamis('typescript')
    const moduleCache = new Map()
    const loadTs = (file) => {
      if (moduleCache.has(file)) return moduleCache.get(file)
      const src = fs.readFileSync(file, 'utf8')
      const js = ts.transpileModule(src, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
      }).outputText
      const module = { exports: {} }
      moduleCache.set(file, module.exports)
      const localRequire = (id) => {
        if (!id.startsWith('.')) return {}
        let p = path.resolve(path.dirname(file), id)
        if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.ts')
        if (!p.endsWith('.ts')) p += '.ts'
        return loadTs(p)
      }
      new Function('exports', 'require', 'module', js)(module.exports, localRequire, module)
      moduleCache.set(file, module.exports)
      return module.exports
    }
    const mod = loadTs(path.join(ROOT, 'packages/vamis-core/src/schema-type-catalog.ts'))
    const valueDomains = {}
    try {
      const imageSrc = fs.readFileSync(path.join(ROOT, 'packages/vamis-core/src/utils/image.ts'), 'utf8')
      const m = imageSrc.match(/THUMB_MODES\s*=\s*new Set<string>\(\[([\s\S]*?)\]\)/)
      if (m) valueDomains['image.thumbMode'] = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1])
    } catch {
      /* 值域读取失败不阻断 */
    }
    const types = mod.TYPE_CATALOGS || {}
    capabilityCache = {
      available: true,
      types,
      aliases: mod.TYPE_ALIASES || {},
      commonProps: mod.COMMON_PROPS || {},
      formProps: mod.FORM_ITEM_PROPS || {},
      formEvents: mod.FORM_ITEM_EVENTS || {},
      globalActions: mod.GLOBAL_ACTIONS || {},
      valueDomains,
      typeCount: Object.keys(types).length,
      propCount: Object.values(types).reduce((n, t) => n + Object.keys(t.properties || {}).length, 0),
      eventCount: Object.values(types).reduce((n, t) => n + Object.keys(t.events || {}).length, 0),
      actionCount: Object.values(types).reduce((n, t) => n + Object.keys(t.actions || {}).length, 0),
    }
  } catch (e) {
    capabilityCache = {
      available: false,
      error: String(e?.message || e),
      types: {}, aliases: {}, commonProps: {}, formProps: {}, formEvents: {}, globalActions: {}, valueDomains: {},
      typeCount: 0, propCount: 0, eventCount: 0, actionCount: 0,
    }
  }
  return capabilityCache
}

function resolveCapabilityType(cat, type) {
  if (!type) return null
  let t = String(type)
  const seen = new Set()
  while (cat.aliases?.[t] && !seen.has(t)) {
    seen.add(t)
    t = cat.aliases[t]
  }
  return t
}

function pathTokens(pathStr) {
  const out = []
  for (const seg of String(pathStr || '').split('.')) {
    const re = /([^\[\]]+)|\[(\d+)\]/g
    let m
    while ((m = re.exec(seg))) out.push(m[2] !== undefined ? Number(m[2]) : m[1])
  }
  return out
}

function walkSchemaPath(schema, tokens) {
  let node = schema
  let type = node && typeof node === 'object' && !Array.isArray(node) && typeof node.type === 'string' ? node.type : null
  for (const token of tokens) {
    if (typeof token === 'number') node = Array.isArray(node) ? node[token] : undefined
    else node = node && typeof node === 'object' ? node[token] : undefined
    if (node && typeof node === 'object' && !Array.isArray(node) && typeof node.type === 'string') type = node.type
  }
  return {
    node,
    type,
    parentIsTyped: !!(node && typeof node === 'object' && !Array.isArray(node) && typeof node.type === 'string'),
  }
}

function catalogEvents(cat, type) {
  const resolved = resolveCapabilityType(cat, type)
  const info = resolved ? cat.types?.[resolved] || cat.types?.[type] : null
  return {
    resolved,
    info,
    events: {
      ...(info?.events || {}),
      ...(info?.formItem ? cat.formEvents || {} : {}),
    },
    actions: { ...(info?.actions || {}) },
  }
}

function capabilityProp(cat, type, prop) {
  const resolved = resolveCapabilityType(cat, type)
  const info = resolved ? cat.types?.[resolved] || cat.types?.[type] : null
  let doc = info?.properties?.[prop]
  if (!doc && cat.commonProps?.[prop]) doc = cat.commonProps[prop]
  if (!doc && info?.formItem && cat.formProps?.[prop]) doc = cat.formProps[prop]
  const description = doc ? String(doc.description || doc.title || '') : ''
  return { resolved, info, supported: !!doc, description }
}

function auditRowCapabilities(pageKey, row, cat) {
  const hits = []
  if (!cat?.available) return { hits, unsupported: [], available: false }
  const seen = new Set()
  const addHit = (hit) => {
    const k = `${hit.kind}|${hit.path}|${hit.ownerType}|${hit.name}|${hit.supported}`
    if (seen.has(k)) return
    seen.add(k)
    hits.push(hit)
  }
  const schemas = [row.a?.rawValue, row.v?.rawValue].filter((x) => x && typeof x === 'object')
  for (const d of row.real || []) {
    const tokens = pathTokens(d.path)
    const oi = tokens.indexOf('onEvent')
    if (oi >= 0 && oi + 1 < tokens.length && typeof tokens[oi + 1] === 'string') {
      const owner = walkSchemaPath(schemas[0], tokens.slice(0, oi))
      const ev = catalogEvents(cat, owner.type)
      const eventName = tokens[oi + 1]
      addHit({
        kind: 'event',
        path: d.path,
        ownerType: ev.resolved || owner.type || '?',
        name: eventName,
        supported: !!ev.events[eventName],
        declared: !!ev.events[eventName],
      })
      continue
    }
    const leaf = tokens[tokens.length - 1]
    const owner = schemas.length ? walkSchemaPath(schemas[0], tokens.slice(0, -1)) : { type: null, parentIsTyped: false }
    if (leaf === 'actionType') {
      const vals = new Set()
      for (const v of [d.amis, d.vamis]) if (typeof v === 'string') vals.add(v)
      const cap = catalogEvents(cat, owner.type)
      for (const action of vals) {
        const supported = !!(cat.globalActions?.[action] || cap.actions[action])
        addHit({ kind: 'action', path: d.path, ownerType: cap.resolved || owner.type || '?', name: action, supported, declared: supported })
      }
      continue
    }
    if (typeof leaf === 'string' && owner.parentIsTyped && owner.type) {
      const prop = capabilityProp(cat, owner.type, leaf)
      const resolved = prop.resolved || owner.type
      const values = cat.valueDomains?.[`${resolved}.${leaf}`] || cat.valueDomains?.[`${owner.type}.${leaf}`]
      addHit({
        kind: 'prop',
        path: d.path,
        ownerType: resolved,
        name: leaf,
        supported: prop.supported,
        declared: prop.supported,
        values,
        description: prop.description,
      })
    }
  }
  // 单侧缺失的示例（Amis 独有）没有 diff 路径：扫描整棵 Amis schema 的事件/动作辅助判断
  if (row.status === 'a-only' || !(row.real || []).length) {
    const visit = (node, inheritedType) => {
      if (Array.isArray(node)) {
        for (const it of node) visit(it, inheritedType)
        return
      }
      if (!node || typeof node !== 'object') return
      const ownType = typeof node.type === 'string' ? node.type : inheritedType
      const cap = catalogEvents(cat, ownType)
      if (node.onEvent && typeof node.onEvent === 'object' && !Array.isArray(node.onEvent)) {
        for (const eventName of Object.keys(node.onEvent)) {
          addHit({
            kind: 'event',
            path: `${ownType || '接续父级'}.onEvent.${eventName}`,
            ownerType: cap.resolved || ownType || '?',
            name: eventName,
            supported: !!cap.events[eventName],
            declared: !!cap.events[eventName],
          })
        }
      }
      if (typeof node.actionType === 'string') {
        const action = node.actionType
        const supported = !!(cat.globalActions?.[action] || cap.actions[action])
        addHit({ kind: 'action', path: `${ownType || '接续父级'}.actionType`, ownerType: cap.resolved || ownType || '?', name: action, supported, declared: supported })
      }
      for (const [k, val] of Object.entries(node)) {
        if (k === 'onEvent' || k === 'actionType') continue
        visit(val, ownType)
      }
    }
    for (const s of schemas) visit(s, null)
  }
  return {
    hits,
    unsupported: hits.filter((h) => !h.supported),
    available: true,
    catalog: { types: cat.typeCount, props: cat.propCount, events: cat.eventCount, actions: cat.actionCount },
  }
}

const VAMIS_OPTIMIZATION_RULES = [
  {
    id: 'cards-masonry-h-stretch',
    pageKey: 'cards.md',
    match: (pageKey, row, audit) => {
      if (pageKey !== 'cards.md' || row.status !== 'paired') return false
      const diffs = row.real || []
      if (!diffs.length) return false
      const allowedPaths = new Set(['body.card.body[0].thumbMode', 'body.card.body[0].height'])
      if (!diffs.every((d) => allowedPaths.has(d.path))) return false
      const thumb = diffs.find((d) => d.path === 'body.card.body[0].thumbMode')
      if (!thumb) return false
      const thumbOk =
        typeof thumb.amis === 'string' && thumb.amis === 'cover' &&
        typeof thumb.vamis === 'string' && thumb.vamis.includes('h-stretch')
      const capOk = (audit?.hits || []).some(
        (h) => h.kind === 'prop' && h.ownerType === 'image' && h.name === 'thumbMode' && h.supported && h.values?.includes('h-stretch'),
      )
      const heightDiffs = diffs.filter((d) => d.path === 'body.card.body[0].height')
      const heightOk = heightDiffs.every(
        (d) => typeof d.amis === 'string' && d.amis.includes('imageHeight') && typeof d.vamis === 'string' && d.vamis.includes('imageHeight'),
      )
      return thumbOk && capOk && heightOk
    },
    reason:
      'Vamis 能力优化保留：Image.thumbMode 已支持 h-stretch（THUMB_MODES：contain/cover/w-full/h-full/h-stretch；schema-type-catalogs.ts image.thumbMode）；Vamis 文档有意用表达式在 h-stretch（按 imageHeight 拉伸、宽度吃满）与 cover（默认 110px 缩略图）间切换展示该能力，Amis 原文只有 cover、无 h-stretch 模式，故不列待对齐、无需配套代码。',
    capability: 'Image.thumbMode（属性，支持 h-stretch）',
  },
]

export async function analyzeSchemaSourceParity(opts = {}) {
  const linkPolicy = opts.linkPolicy === 'strict' ? 'strict' : 'allow-links'
  const allowLinks = linkPolicy !== 'strict'
  const loaded = await loadPages()
  const { vPages, aPages, entries, pageAlias } = loaded

  const totals = {
    vPages: 0,
    aPages: 0,
    vExamples: 0,
    aExamples: 0,
    paired: 0,
    vOnly: 0,
    aOnly: 0,
    same: 0,
    brandLink: 0,
    otherPaired: 0,
    otherRows: 0,
    scopeDiffRows: 0,
    headingDiffRows: 0,
    parseIssues: [],
    diffEntries: { value: 0, 'amis-extra': 0, 'vamis-extra': 0, brand: 0, link: 0, 'brand+link': 0 },
    wrapperFields: 0,
  }
  const capCatalog = loadCapabilityCatalog()
  const pages = []
  for (const { vRel, aRel } of entries) {
    const vp = vRel ? vPages.get(vRel) : null
    const ap = aRel ? aPages.get(aRel) : null
    const vItems = vp ? prepareItems('vamis', vp.rawDoc) : []
    const aItems = ap ? prepareItems('amis', ap.rawDoc) : []
    if (vItems.length) {
      totals.vPages++
      totals.vExamples += vItems.length
    }
    if (aItems.length) {
      totals.aPages++
      totals.aExamples += aItems.length
    }
    const pairs = []
    const usedV = new Set()
    const usedA = new Set()
    const pair = (v, a, how) => {
      usedV.add(v.idx)
      usedA.add(a.idx)
      pairs.push({ v, a, how })
    }
    // Stage 1: exact pathText
    const vGroups = new Map()
    const aGroups = new Map()
    for (const v of vItems) {
      if (!vGroups.has(v.pathText)) vGroups.set(v.pathText, [])
      vGroups.get(v.pathText).push(v)
    }
    for (const a of aItems) {
      if (!aGroups.has(a.pathText)) aGroups.set(a.pathText, [])
      aGroups.get(a.pathText).push(a)
    }
    for (const [k, varr] of vGroups) {
      const aarr = aGroups.get(k)
      if (!aarr) continue
      const n = Math.min(varr.length, aarr.length)
      for (let i = 0; i < n; i++) pair(varr[i], aarr[i], 'heading')
    }
    // Stage 1b: normalized heading path
    const vGroupsN = new Map()
    const aGroupsN = new Map()
    for (const v of vItems) {
      if (usedV.has(v.idx)) continue
      const k = v.pathText.split(' > ').map(headingNorm).join('>')
      if (!vGroupsN.has(k)) vGroupsN.set(k, [])
      vGroupsN.get(k).push(v)
    }
    for (const a of aItems) {
      if (usedA.has(a.idx)) continue
      const k = a.pathText.split(' > ').map(headingNorm).join('>')
      if (!aGroupsN.has(k)) aGroupsN.set(k, [])
      aGroupsN.get(k).push(a)
    }
    for (const [k, varr] of vGroupsN) {
      const aarr = aGroupsN.get(k)
      if (!aarr) continue
      const n = Math.min(varr.length, aarr.length)
      for (let i = 0; i < n; i++) pair(varr[i], aarr[i], 'heading-normalized')
    }
    // Stage 2: content similarity on parsed raw values (保持既有配对口径)
    const vLeft = vItems.filter((x) => !usedV.has(x.idx))
    const aLeft = aItems.filter((x) => !usedA.has(x.idx))
    const cands = []
    for (const v of vLeft) {
      for (const a of aLeft) {
        if (v.rawValue == null || a.rawValue == null) continue
        const rawDiffs = []
        compareValues(a.rawValue, v.rawValue, '', '', rawDiffs, true)
        const real = rawDiffs.filter((d) => !ALLOWED_KINDS.has(d.kind))
        const sim = valueSimilarity(a.rawValue, v.rawValue)
        const related = headingRelated(v.pathText, a.pathText)
        let qualify = false
        let score = 0
        if (real.length === 0) {
          qualify = true
          score = 100 + (related ? 1 : 0)
        } else if (sim >= 0.8) {
          qualify = true
          score = 80 + sim * 10 + (related ? 5 : 0)
        } else if (sim >= 0.55 && related) {
          qualify = true
          score = 70 + sim * 10 + 5
        }
        if (qualify) cands.push({ v, a, sim, related, exact: real.length === 0, score })
      }
    }
    cands.sort(
      (x, y) =>
        y.score - x.score || y.sim - x.sim || Math.abs(x.v.idx - x.a.idx) - Math.abs(y.v.idx - y.a.idx),
    )
    for (const c of cands) {
      if (usedV.has(c.v.idx) || usedA.has(c.a.idx)) continue
      pair(c.v, c.a, c.exact ? 'content-equal' : 'content-similar')
    }
    {
      const vRest = vItems.filter((x) => !usedV.has(x.idx))
      const aRest = aItems.filter((x) => !usedA.has(x.idx))
      if (aRest.length === 1 && vRest.length > 0) {
        const a = aRest[0]
        let best = null
        for (const v of vRest) {
          if (v.rawValue == null || a.rawValue == null) continue
          const sim = valueSimilarity(a.rawValue, v.rawValue)
          if (sim >= 0.7 && (!best || sim > best.sim)) best = { v, sim }
        }
        if (best) pair(best.v, a, 'content-similar')
      } else if (vRest.length === 1 && aRest.length > 0) {
        const v = vRest[0]
        let best = null
        for (const a of aRest) {
          if (v.rawValue == null || a.rawValue == null) continue
          const sim = valueSimilarity(a.rawValue, v.rawValue)
          if (sim >= 0.7 && (!best || sim > best.sim)) best = { a, sim }
        }
        if (best) pair(v, best.a, 'content-similar')
      }
    }

    const rows = []
    for (const pr of pairs) {
      const { v, a } = pr
      const diffs = []
      if (v.liveValue != null && a.liveValue != null) {
        compareValues(a.liveValue, v.liveValue, '', '', diffs, allowLinks)
      }
      const real = diffs.filter((d) => !ALLOWED_KINDS.has(d.kind))
      const allowed = diffs.filter((d) => ALLOWED_KINDS.has(d.kind))
      for (const d of diffs) totals.diffEntries[d.kind] = (totals.diffEntries[d.kind] || 0) + 1
      const notes = []
      if (v.liveValue == null || a.liveValue == null) {
        notes.push('schema 解析失败，无法比较字段')
        totals.parseIssues.push({
          page: vRel || aRel,
          section: v.pathText || a.pathText,
          side: v.liveValue == null ? 'Vamis' : 'Amis',
          error: (v.liveValue == null ? v.strictError : a.strictError) || 'parse failed',
        })
      }
      if (v.strictError) {
        const suffix = real.length === 0 ? '；宽容解析后字段与 Amis 一致' : '；宽容解析后继续比对'
        notes.push(`Vamis 围栏严格 JSON 解析失败：${v.strictError.split('\n')[0]}${suffix}`)
        totals.parseIssues.push({
          page: vRel || aRel,
          section: v.pathText || a.pathText,
          side: 'Vamis 严格解析',
          error: v.strictError.split('\n')[0],
        })
      }
      if (a.strictError) {
        const suffix = real.length === 0 ? '；宽容解析后字段与 Vamis 一致' : '；宽容解析后继续比对'
        notes.push(`Amis 围栏 JSON5 解析失败：${a.strictError.split('\n')[0]}${suffix}`)
        totals.parseIssues.push({
          page: vRel || aRel,
          section: a.pathText || a.pathText,
          side: 'Amis 严格解析',
          error: a.strictError.split('\n')[0],
        })
      }
      if (v.pathText !== a.pathText) {
        notes.push(
          `章节路径不同：Amis「${a.pathText || '（无小节标题）'}」↔ Vamis「${v.pathText || '（无小节标题）'}」`,
        )
      }
      if ((v.scope || '') !== (a.scope || '')) {
        notes.push(`围栏 scope 不同：Amis「${a.scope || '默认(不包 page)'}」↔ Vamis「${v.scope || '默认(body)'}」`)
        totals.scopeDiffRows++
      }
      if (v.pathText !== a.pathText) totals.headingDiffRows++
      let conclusion
      if (v.liveValue == null || a.liveValue == null || v.strictError || a.strictError || real.length)
        conclusion = '存在其他差异'
      else if (allowed.length) conclusion = '仅品牌与链接差异'
      else conclusion = '一致'
      rows.push({
        status: 'paired',
        how: pr.how,
        v,
        a,
        diffs,
        real,
        allowed,
        notes,
        conclusion,
      })
    }
    for (const v of vItems) {
      if (usedV.has(v.idx)) continue
      rows.push({
        status: 'v-only',
        v,
        conclusion: '存在其他差异',
        notes: [aRel ? 'Amis 同页无对应示例（Vamis 新增/独有）' : 'Amis 文档站无此路由页面（Vamis 独有）'],
        diffs: [],
        real: [],
        allowed: [],
      })
    }
    for (const a of aItems) {
      if (usedA.has(a.idx)) continue
      rows.push({
        status: 'a-only',
        a,
        conclusion: '存在其他差异',
        notes: [vRel ? 'Vamis 同页无对应示例（Vamis 缺失）' : 'Vamis 文档无此页面'],
        diffs: [],
        real: [],
        allowed: [],
      })
    }
    const rowKey = (r) => (r.v ? r.v.idx : 100000 + r.a.idx)
    rows.sort((x, y) => rowKey(x) - rowKey(y))
    for (const r of rows) {
      if (r.status === 'paired') {
        totals.paired++
        if (r.conclusion === '一致') totals.same++
        else if (r.conclusion === '仅品牌与链接差异') totals.brandLink++
        else {
          totals.otherPaired++
          totals.otherRows++
        }
      } else if (r.status === 'v-only') {
        totals.vOnly++
        totals.otherRows++
      } else {
        totals.aOnly++
        totals.otherRows++
      }
    }
    // 检测纯 wrapper 差异（方便区分 scope 包装新增的差异）
    for (const r of rows) {
      if (r.status !== 'paired' || !r.real?.length) continue
      if (r.notes.some((n) => n.startsWith('围栏 scope 不同'))) totals.wrapperFields += r.real.length
    }
    const pageKey = vRel || aRel
    for (const row of rows) {
      row.capabilityAudit = auditRowCapabilities(pageKey, row, capCatalog)
      row.vamisOptimization = VAMIS_OPTIMIZATION_RULES.find((rule) => rule.pageKey === pageKey && rule.match(pageKey, row, row.capabilityAudit)) || null
      row.codeImpact = row.vamisOptimization
        ? { level: 'none', label: '不需要', reason: 'Vamis 能力优化保留；无需对齐/无需配套代码（见 Vamis 能力优化清单）' }
        : assessCodeImpact(pageKey, row, row.capabilityAudit)
    }
    const meta = vRel ? loaded.vMeta.get(vRel) : null
    const group = meta?.group || '组件'
    const title = meta?.title || vp?.rawDoc.title || ap?.rawDoc.title || vRel || aRel
    pages.push({
      key: vRel || aRel,
      vRel,
      aRel,
      aRoute: ap?.routePath || '',
      group,
      title,
      vCount: vItems.length,
      aCount: aItems.length,
      rows,
    })
  }
  return {
    linkPolicy,
    capabilityCatalog: { available: capCatalog.available, typeCount: capCatalog.typeCount, propCount: capCatalog.propCount, eventCount: capCatalog.eventCount, actionCount: capCatalog.actionCount },
    totals,
    pages,
    excluded: {
      amisUnrouted: [...aPages.keys()].filter((rel) => false),
      note: `组件文档 ${vPages.size} 页（含无示例页），Amis 路由 ${aPages.size} 页`,
    },
  }
}

/**
 * 判断「把该行 schema 对齐到 Amis 源」是否需要配套修改 Vamis 组件代码。
 * 规则基于当前源码能力快照，后续组件实现变化时同步更新这里即可。
 * level: 'required' 需配套组件代码 | 'review' 待确认 | 'none' 仅改文档 schema 即可
 */
const CODE_IMPACT_RULES = [
  {
    level: 'required',
    match: (key) => ['office-viewer.md', 'office-viewer-excel.md', 'pdf-viewer.md'].includes(key),
    reason: 'OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力',
  },
  {
    level: 'required',
    match: (key, row) =>
      key === 'form/select.md' &&
      JSON.stringify(row.real || []).includes('sortable'),
    reason: 'Select 尚未实现 sortable 拖拽排序（packages/vamis/src/renderers/form/Select.vue 无 sortable，Transfer/Table/InputTable 才有）',
  },
  {
    level: 'required',
    match: (key, row) =>
      key === 'drawer.md' &&
      /可拖拽抽屉大小|resizable/.test(`${row.v?.pathText || ''} ${row.a?.pathText || ''} ${JSON.stringify(row.real || [])}`),
    reason: 'Drawer 尚未实现 resizable 可拖拽调整大小（packages/vamis/src/renderers/Drawer.vue 无 resizable）',
  },
  {
    level: 'required',
    match: (key, row) =>
      key === 'avatar.md' &&
      /mouseenter|mouseleave/.test(`${row.v?.pathText || ''} ${row.a?.pathText || ''}`) &&
      row.status === 'a-only',
    reason: 'Avatar 渲染器未派发 mouseenter / mouseleave，也未接 onEvent 事件处理',
  },
  {
    level: 'required',
    match: (key, row) =>
      key === 'action.md' &&
      row.status === 'a-only' &&
      /弹框结合 reload 刷新下拉框/.test(row.a?.pathText || ''),
    reason: 'Dialog 动作的 reload 尚未接入（packages/vamis-core/src/actions/run.ts 的 dialog 分支不读取 action.reload，overlay 确认后也不触发 scoped.reload）；弹框保存后刷新下拉框需组件代码补齐',
  },
  {
    level: 'required',
    match: (key, row) =>
      key === 'drawer.md' &&
      row.status === 'a-only' &&
      row.a?.rawValue?.drawer?.type === 'form',
    reason: 'Drawer 尚未支持「抽屉根 schema 为 form」及表单提交 close: false 边界（drawerBody 只渲染 drawer.body 子节点，confirm 不提交表单）；该示例需组件代码补齐',
  },
  {
    level: 'review',
    match: (key, row) =>
      key === 'code.md' && JSON.stringify(row.real || []).includes('tagSize'),
    reason: '已复核：Amis 文档把字段写成 tagSize，但 Amis Code.tsx 与 Vamis Code.vue 实际都使用 tabSize；属上游文档笔误，Vamis 不复制错误字段（保留 tabSize），待上游修复示例',
  },
  {
    level: 'none',
    match: (key, row) => (row.notes || []).some((n) => n.includes('JSON5 解析失败')),
    reason: '上游 Amis 示例 JSON5 非法；无需改组件代码，待上游修复示例（Vamis 侧已等价）',
  },
]
function assessCodeImpact(pageKey, row, audit) {
  for (const rule of CODE_IMPACT_RULES) {
    if (rule.match(pageKey, row, audit)) {
      return { level: rule.level, label: rule.level === 'required' ? '需要' : rule.level === 'review' ? '待确认' : '不需要', reason: rule.reason }
    }
  }
  const unsupported = audit?.unsupported || []
  if (unsupported.length) {
    const names = unsupported.slice(0, 4).map((h) => `${h.ownerType}.${h.name}(${h.kind})`).join('、')
    return {
      level: 'review',
      label: '待确认',
      reason: `能力扫描：${names}${unsupported.length > 4 ? ` 等 ${unsupported.length} 项` : ''} 未在 Vamis 组件能力目录（属性/事件/动作）命中；改 schema 前需核对组件实现，必要时配套代码`,
    }
  }
  return { level: 'none', label: '不需要', reason: '仅修改 Vamis 文档 schema 示例（对齐已有字段/结构/值），无需配套组件代码' }
}

export function isFixCandidate(row) {
  return row.status === 'a-only' || (row.status === 'paired' && row.conclusion !== '一致' && row.real.length > 0)
}

export function filterPages(result, filter = {}) {
  const pages = []
  for (const p of result.pages) {
    const comp = filter.component ? String(p.key).replace(/\.md$/, '') : ''
    if (filter.component) {
      const q = filter.component.replace(/\.md$/, '')
      if (!(p.key === `${q}.md` || comp === q || p.key.startsWith(`${q.replace(/\/$/, '')}/`) || p.vRel === q)) continue
    }
    if (filter.page && p.vRel !== filter.page && p.aRel !== filter.page) continue
    const rows = p.rows.filter((r) => {
      if (filter.status === 'fixable' && !isFixCandidate(r)) return false
      if (filter.status === 'non-equal' && r.status !== 'a-only' && !(r.status === 'paired' && r.conclusion !== '一致')) return false
      if (filter.example) {
        const name = r.v ? r.v.pathText : r.a.pathText
        if (!String(name || '').includes(filter.example)) return false
      }
      return true
    })
    if (rows.length) pages.push({ ...p, rows })
  }
  return {
    ...result,
    pages,
  }
}
