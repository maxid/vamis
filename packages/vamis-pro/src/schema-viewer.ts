/**
 * `pro-admin` 页面 Schema 查看器（`schemaViewer`）的纯配置与纯数据归一：
 * 零 Vue / DOM 依赖，可从包根直接导入供服务端或构建期复用。
 */

export interface ProSchemaViewerConfig {
  /** 传对象时默认 true；显式 `false` 关闭 */
  enabled?: boolean
  /** 顶栏自动入口：`'header'`（默认，顶栏按钮 + bare 页浮动按钮）| `'none'`（不自动加入口，仅支持 `actionType: 'proViewSchema'` 手动打开） */
  entry?: 'header' | 'none'
  /** 入口按钮文案（字面量或 `Pro.*` 词包 key），缺省 `'Pro.schemaViewer.entry'` */
  entryLabel?: string
}

export interface NormalizedProSchemaViewerConfig {
  enabled: boolean
  entry: 'header' | 'none'
  entryLabel?: string
}

export function normalizeProSchemaViewerConfig(raw: unknown): NormalizedProSchemaViewerConfig {
  if (raw === true) return { enabled: true, entry: 'header' }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { enabled: false, entry: 'header' }
  const obj = raw as Record<string, unknown>
  const entryLabel = typeof obj.entryLabel === 'string' && obj.entryLabel.trim() ? obj.entryLabel : undefined
  return {
    enabled: obj.enabled !== false,
    entry: obj.entry === 'none' ? 'none' : 'header',
    ...(entryLabel !== undefined ? { entryLabel } : {}),
  }
}

/**
 * 转为可安全 JSON/YAML 序列化的纯数据副本：去掉函数 / symbol / undefined 属性，循环引用跳过，
 * 字符串（含 `"${...}"` 模板占位）原样保留，绝不执行表达式。
 */
export function toJsonSafeValue(value: unknown): unknown {
  const ancestors = new Set<object>()
  const walk = (input: unknown, depth: number): unknown => {
    if (input === undefined) return undefined
    if (input === null) return null
    const t = typeof input
    if (t === 'string' || t === 'boolean') return input
    if (t === 'number') return Number.isFinite(input as number) ? input : null
    if (t === 'bigint') return String(input)
    if (t !== 'object') return undefined
    if (input instanceof Date) return input.toISOString()
    if (depth >= 200 || ancestors.has(input as object)) return undefined
    ancestors.add(input as object)
    try {
      if (Array.isArray(input)) {
        return input.map((item) => {
          const next = walk(item, depth + 1)
          return next === undefined ? null : next
        })
      }
      const out: Record<string, unknown> = {}
      for (const key of Object.keys(input as Record<string, unknown>)) {
        if (key === '__proto__') continue
        const next = walk((input as Record<string, unknown>)[key], depth + 1)
        if (next !== undefined) out[key] = next
      }
      return out
    } finally {
      ancestors.delete(input as object)
    }
  }
  return walk(value, 0) ?? null
}

export type SchemaCodeTokenKind = 'key' | 'string' | 'number' | 'literal' | 'comment' | 'punct' | 'plain'

export interface SchemaCodeToken {
  kind: SchemaCodeTokenKind
  text: string
}

const KEY_STICKY = /([^\s:"'#{}[\],]+)(?=\s*:(?:\s|$|#))/y
const NUM_STICKY = /(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?=$|[\s,\]}#])/y
const LIT_STICKY = /(true|false|null)(?=$|[\s,\]}#])/iy

function pushToken(out: SchemaCodeToken[], kind: SchemaCodeTokenKind, text: string): void {
  if (!text) return
  const last = out[out.length - 1]
  if (last && last.kind === kind) last.text += text
  else out.push({ kind, text })
}

function canStartToken(prevChar: string | undefined): boolean {
  return prevChar === undefined || prevChar === ' ' || prevChar === '\t' || prevChar === ':' || prevChar === '[' || prevChar === '{' || prevChar === ',' || prevChar === '-' || prevChar === '\n'
}

/**
 * 面向 Schema 展示的轻量逐行词法高亮（支持 JSON、YAML 单双引号字符串、`#` 注释与 `|`/`>` 块标量）。
 * 纯数据输出、不产 HTML；任意输入都满足「每行 token.text 拼接 === 原行文本」，不吞改 `${...}`。
 */
export function tokenizeSchemaSource(text: string): SchemaCodeToken[][] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n$/, '')
  const rawLines = normalized ? normalized.split('\n') : []
  const result: SchemaCodeToken[][] = []
  let inBlockScalar = false
  let blockParentIndent = 0
  let blockContentIndent: number | null = null

  for (const line of rawLines) {
    if (inBlockScalar) {
      const trimmed = line.trim()
      const indent = line.length - line.trimStart().length
      if (trimmed === '') {
        result.push([{ kind: 'string', text: line }])
        continue
      }
      if (blockContentIndent === null && indent > blockParentIndent) blockContentIndent = indent
      if (blockContentIndent !== null && indent >= blockContentIndent) {
        result.push([{ kind: 'string', text: line }])
        continue
      }
      inBlockScalar = false
      blockContentIndent = null
    }

    const tokens: SchemaCodeToken[] = []
    let i = 0
    let valueExpected = false
    while (i < line.length) {
      const ch = line[i]!
      if (ch === ' ') {
        let j = i + 1
        while (j < line.length && line[j] === ' ') j++
        pushToken(tokens, 'plain', line.slice(i, j))
        i = j
        continue
      }
      if (ch === '#' && (i === 0 || line[i - 1] === ' ' || line[i - 1] === '\t')) {
        pushToken(tokens, 'comment', line.slice(i))
        valueExpected = false
        break
      }
      if (ch === '"' || ch === "'") {
        const quote = ch
        let j = i + 1
        while (j < line.length) {
          if (quote === '"' && line[j] === '\\') {
            j += 2
            continue
          }
          if (quote === "'" && line[j] === "'" && line[j + 1] === "'") {
            j += 2
            continue
          }
          if (line[j] === quote) {
            j += 1
            break
          }
          j += 1
        }
        j = Math.min(j, line.length)
        let k = j
        while (k < line.length && line[k] === ' ') k++
        const isKey = line[k] === ':' && (k + 1 >= line.length || /[\s#]/.test(line[k + 1]!))
        pushToken(tokens, isKey ? 'key' : 'string', line.slice(i, j))
        valueExpected = false
        i = j
        continue
      }
      if (canStartToken(line[i - 1])) {
        KEY_STICKY.lastIndex = i
        const keyMatch = KEY_STICKY.exec(line)
        if (keyMatch) {
          pushToken(tokens, 'key', keyMatch[1])
          valueExpected = false
          i += keyMatch[1].length
          continue
        }
        NUM_STICKY.lastIndex = i
        const numMatch = NUM_STICKY.exec(line)
        if (numMatch) {
          pushToken(tokens, 'number', numMatch[0])
          valueExpected = false
          i += numMatch[0].length
          continue
        }
        LIT_STICKY.lastIndex = i
        const litMatch = LIT_STICKY.exec(line)
        if (litMatch) {
          pushToken(tokens, 'literal', litMatch[0])
          valueExpected = false
          i += litMatch[0].length
          continue
        }
      }
      if (valueExpected && ch === '$' && line[i + 1] === '{') {
        const close = line.indexOf('}', i + 2)
        const end = close >= 0 ? close + 1 : line.length
        pushToken(tokens, 'string', line.slice(i, end))
        valueExpected = false
        i = end
        continue
      }
      if (ch === '{') {
        pushToken(tokens, 'punct', ch)
        valueExpected = false
        i += 1
        continue
      }
      if (ch === '}' || ch === ']' || ch === ',') {
        pushToken(tokens, 'punct', ch)
        valueExpected = false
        i += 1
        continue
      }
      if (ch === ':') {
        pushToken(tokens, 'punct', ch)
        valueExpected = i + 1 >= line.length || /[\s#]/.test(line[i + 1]!)
        i += 1
        continue
      }
      if (valueExpected && ch !== '[') {
        let j = i
        while (j < line.length) {
          const cj = line[j]!
          if (cj === ',' || cj === ']' || cj === '}' || cj === '{') break
          if (cj === '#' && j > i && (line[j - 1] === ' ' || line[j - 1] === '\t')) break
          j++
        }
        if (j > i) {
          pushToken(tokens, 'string', line.slice(i, j))
          valueExpected = false
          i = j
          continue
        }
      }
      pushToken(tokens, 'plain', ch)
      i += 1
    }
    result.push(tokens)

    if (/:\s*[|>][+-]?\d*\s*(?:#.*)?$/.test(line)) {
      inBlockScalar = true
      blockParentIndent = line.length - line.trimStart().length
      blockContentIndent = null
    }
  }
  return result
}
