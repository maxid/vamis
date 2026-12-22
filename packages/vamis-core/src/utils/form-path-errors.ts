/**
 * FormItem 路径级错误：对齐 Amis `FormStore.setFormItemErrors` 的
 * `getItemsByPath`。`errors: { 'table[0].a': '...' }` /
 * `combo.table[0].b` 在容器作用域里逐层剥掉前缀，子 FormItem 只读相对键。
 */

import type { PlainObject } from '../types'
import { isFormItemType } from '../schema-type-catalog'
import type { SchemaObject } from '../types'
import { inputTableCellMode, inputTableCellSchema } from './input-table'
import { keyToPath } from './path-value'

function errorMessage(raw: unknown): string {
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String).join('；')
  if (raw == null) return ''
  return String(raw)
}

export function joinErrorPath(tokens: string[]): string {
  return tokens.join('.')
}

export interface RelativeFormErrors {
  /** errors 里精确命中当前项 name 的文案。 */
  direct: string
  /** 去掉当前容器前缀后的相对路径 → 文案。 */
  fields: Record<string, string>
}

/**
 * 读取当前容器 / 表单作用域的路径级错误。
 * 精确 key（`table`）归 direct；`table[0].a`、`table.0.a` 统一剥成 `0.a`。
 */
export function relativeFormErrors(
  errors: PlainObject | null | undefined,
  basePath: string,
): RelativeFormErrors {
  const baseTokens = keyToPath(basePath)
  const out: RelativeFormErrors = { direct: '', fields: {} }
  if (!errors || typeof errors !== 'object' || !baseTokens.length) return out
  const baseKey = joinErrorPath(baseTokens)
  for (const [key, raw] of Object.entries(errors)) {
    const message = errorMessage(raw)
    if (!key || !message) continue
    const tokens = keyToPath(key)
    if (!tokens.length) continue
    if (tokens.length === baseTokens.length && tokens.every((part, i) => part === baseTokens[i])) {
      if (!out.direct) out.direct = message
      continue
    }
    if (key === baseKey) {
      if (!out.direct) out.direct = message
      continue
    }
    if (tokens.length <= baseTokens.length) continue
    if (!baseTokens.every((part, i) => tokens[i] === part)) continue
    const relative = joinErrorPath(tokens.slice(baseTokens.length))
    if (relative && !out.fields[relative]) out.fields[relative] = message
  }
  return out
}

/**
 * 把相对容器的字段错误分布到行（InputTable / Combo 多行）。
 * 行路径按 Vamis `row.path` 的 dot 数字路径（`0` / `0.1`）匹配，取最长前缀；
 * 剩下 tokens 为该行内表单项的相对 name。
 */
export function spreadRowPathErrors(
  fields: Record<string, string> | null | undefined,
  rowPaths: readonly string[],
): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {}
  if (!fields || typeof fields !== 'object') return out
  const rows = rowPaths
    .map((path) => ({ path, tokens: keyToPath(path) }))
    .filter((row) => row.tokens.length > 0)
    .sort((a, b) => b.tokens.length - a.tokens.length)
  for (const [key, message] of Object.entries(fields)) {
    if (!message) continue
    const tokens = keyToPath(key)
    const match = rows.find((row) =>
      row.tokens.length <= tokens.length
      && row.tokens.every((part, i) => tokens[i] === part),
    )
    if (!match) continue
    const rest = tokens.slice(match.tokens.length)
    if (!rest.length) continue
    const bucket = out[match.path] || (out[match.path] = {})
    const field = joinErrorPath(rest)
    if (field && !bucket[field]) bucket[field] = message
  }
  return out
}

/** 合并本地校验错误与父级下发的路径错误；本地文案优先。 */
export function mergeRowFieldErrors(
  local: Record<string, string> | undefined,
  incoming: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!local || !Object.keys(local).length) return incoming
  if (!incoming || !Object.keys(incoming).length) return local
  return { ...incoming, ...local }
}

function itemNameTokens(item: SchemaObject): string[] {
  return item.name ? keyToPath(String(item.name)) : []
}

function directFormNodes(nodes: unknown[]): SchemaObject[] {
  const out: SchemaObject[] = []
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return
    const item = node as SchemaObject
    if (item.name) out.push(item)
    const type = String(item.type || '').toLowerCase()
    if (type === 'combo' || type === 'input-table' || type === 'each' || type === 'input-array') return
    for (const key of ['body', 'controls', 'columns', 'items'] as const) {
      const raw = item[key]
      if (raw == null) continue
      for (const child of Array.isArray(raw) ? raw : [raw]) visit(child)
    }
  }
  for (const node of nodes) visit(node)
  return out
}

function inputTableColumnLive(item: SchemaObject, col: SchemaObject): boolean {
  const mode = inputTableCellMode({
    needConfirm: item.needConfirm !== false,
    editing: false,
    wrapped: !!(item.addable || item.editable || item.removable),
  })
  const cell = inputTableCellSchema(col, mode)
  return isFormItemType(String(cell.type || ''))
}

function resolveRemainingInItem(
  item: SchemaObject,
  tokens: string[],
): boolean {
  if (!tokens.length) return true
  const type = String(item.type || '').toLowerCase()
  if (type === 'combo') {
    let rest = tokens
    if (item.multiple === true) {
      if (!/^\d+$/.test(rest[0] || '')) return false
      rest = rest.slice(1)
    }
    if (!rest.length) return false
    const children = directFormNodes(Array.isArray(item.items) ? item.items : [])
    return matchItemByTokens(children, rest)
  }
  if (type === 'input-table') {
    let index = 0
    while (index < tokens.length && /^\d+$/.test(tokens[index])) index += 1
    if (index === 0) return false
    const rest = tokens.slice(index)
    const columns = (Array.isArray(item.columns) ? item.columns : [])
      .filter((col): col is SchemaObject => !!col && typeof col === 'object' && !Array.isArray(col))
    for (const col of columns) {
      if (!col.name) continue
      const nameTokens = itemNameTokens(col)
      if (nameTokens.length > rest.length) continue
      if (!nameTokens.every((part, i) => rest[i] === part)) continue
      const tail = rest.slice(nameTokens.length)
      if (!tail.length) {
        return inputTableColumnLive(item, col)
      }
      if (resolveRemainingInItem(col, tail)) return true
    }
    return false
  }
  return false
}

function matchItemByTokens(items: SchemaObject[], tokens: string[]): boolean {
  for (const item of items) {
    const nameTokens = itemNameTokens(item)
    if (!nameTokens.length || nameTokens.length > tokens.length) continue
    if (!nameTokens.every((part, i) => tokens[i] === part)) continue
    const rest = tokens.slice(nameTokens.length)
    if (!rest.length) return true
    if (resolveRemainingInItem(item, rest)) return true
  }
  return false
}

/**
 * 对齐 Amis `getItemsByPath` 的静态可解析性：服务端 errors 的路径 key 是否
 * 能落到一个实际渲染的 FormItem（InputTable 的 quickEdit inline 草稿域除外，
 * 与 Amis 文档「Table 校验」示例一致进表单 restError）。
 */
export function formErrorPathResolved(nodes: SchemaObject[], key: string): boolean {
  if (!key || key.startsWith('__')) return false
  const tokens = keyToPath(key)
  if (!tokens.length) return false
  return matchItemByTokens(directFormNodes(nodes), tokens)
}

/** 未匹配到具体 FormItem 的服务端错误列表（Amis `Form-restError`）。 */
export function unmatchedFormErrorMessages(
  errors: PlainObject | null | undefined,
  nodes: SchemaObject[],
): string[] {
  const out: string[] = []
  if (!errors || typeof errors !== 'object') return out
  for (const [key, raw] of Object.entries(errors)) {
    if (!key || key === '__form') continue
    const message = errorMessage(raw)
    if (!message) continue
    if (formErrorPathResolved(nodes, key)) continue
    out.push(message)
  }
  return out
}
