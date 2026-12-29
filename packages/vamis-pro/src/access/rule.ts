import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import { assertAccessToken, assertSafeAccessExpr, assertSubjectVar } from './expression'

export type ProAccessMode = 'frontend' | 'backend' | 'mixed'

export type ProAccessOnDeny = 'hide' | 'disable' | 'forbidden' | 'fallback'

export interface ProAccessAllAnyList {
  all?: readonly string[]
  any?: readonly string[]
}

export interface ProAccessRule {
  codes?: readonly string[] | ProAccessAllAnyList
  roles?: readonly string[] | ProAccessAllAnyList
  mode?: 'all' | 'any'
  /** 行级表达式片段（也可直接写在节点 `accessExpr` 字段上）；与 codes/roles 结果用 && 组合。 */
  accessExpr?: string
}

/** 路由 / 节点上 `access` 字段的输入：规则对象、命名规则键名，或行级 accessExpr 字符串。 */
export type ProAccessRuleInput = ProAccessRule | string

export interface ProAccessSubject {
  userId?: string | number
  roles: string[]
  codes: string[]
  permissionRevision?: string | number
  attrs?: Record<string, string | number | boolean | null>
}

export interface ProAccessConfig {
  accessMode?: ProAccessMode
  subject?: ProAccessSubject
  subjectApi?: string | Record<string, unknown>
  rules?: Record<string, ProAccessRule>
  onDeny?: ProAccessOnDeny
  onRouteUnlisted?: 'forbidden' | 'allow'
  fallback?: Record<string, unknown>
}

export interface AccessEvalOptions {
  rules?: Record<string, ProAccessRule>
  path?: string
  subjectVar?: string
  accessExpr?: string
  accessExprEvaluator?: (expr: string, subject: ProAccessSubject) => boolean
}

interface ParsedListGroup {
  all?: string[]
  any?: string[]
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function invalid(path: string, message?: string): never {
  throw new ProCompileError('INVALID_ACCESS_RULE', path, message)
}

function parseStringList(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) invalid(path)
  return (value as unknown[]).map((item, index) => assertAccessToken(item, `${path}[${index}]`))
}

function parseListGroup(value: unknown, path: string): ParsedListGroup {
  if (Array.isArray(value)) return { any: parseStringList(value, path) }
  if (isPlainObject(value)) {
    const all = value.all !== undefined ? parseStringList(value.all, `${path}.all`) : undefined
    const any = value.any !== undefined ? parseStringList(value.any, `${path}.any`) : undefined
    if (all === undefined && any === undefined) invalid(path)
    return { all, any }
  }
  return invalid(path)
}

function validateOnDeny(value: unknown, path: string): ProAccessOnDeny {
  if (value === 'hide' || value === 'disable' || value === 'forbidden' || value === 'fallback') return value
  return invalid(path)
}

function resolveRuleInput(
  rule: ProAccessRuleInput | undefined,
  rules: Record<string, ProAccessRule> | undefined,
  path: string,
): { rule?: ProAccessRule; accessExpr?: string } {
  if (rule === undefined || rule === null) return {}
  if (typeof rule === 'string') {
    const key = rule.trim()
    if (!key) invalid(path)
    if (rules && Object.prototype.hasOwnProperty.call(rules, key)) {
      const named = rules[key]
      if (!isPlainObject(named)) invalid(path)
      const namedExpr = named.accessExpr
      return {
        rule: named,
        ...(namedExpr !== undefined ? { accessExpr: assertSafeAccessExpr(namedExpr, `${path}.accessExpr`) } : {}),
      }
    }
    return { accessExpr: assertSafeAccessExpr(key, path) }
  }
  if (!isPlainObject(rule)) invalid(path)
  const innerExpr = (rule as ProAccessRule).accessExpr
  return {
    rule,
    ...(innerExpr !== undefined ? { accessExpr: assertSafeAccessExpr(innerExpr, `${path}.accessExpr`) } : {}),
  }
}

export function buildAccessExpr(
  access: ProAccessRuleInput | undefined,
  options: { rules?: Record<string, ProAccessRule>; subjectVar?: string; accessExpr?: string; path?: string } = {},
): string {
  const path = options.path ?? 'access'
  const subjectVar = assertSubjectVar(options.subjectVar ?? 'accessSubject', `${path}.subjectVar`)
  const { rule, accessExpr: accessStringExpr } = resolveRuleInput(access, options.rules, path)

  const parts: string[] = []
  if (rule !== undefined) {
    const mode = rule.mode ?? 'any'
    if (mode !== 'all' && mode !== 'any') invalid(`${path}.mode`)
    const groups: string[] = []
    for (const field of ['codes', 'roles'] as const) {
      const spec = rule[field]
      if (spec === undefined) continue
      const group = parseListGroup(spec, `${path}.${field}`)
      const groupParts: string[] = []
      if (group.all !== undefined) {
        const items = group.all.map((token) => `ARRAYINCLUDES(${subjectVar}.${field}, '${token}')`)
        groupParts.push(items.length > 1 ? `(${items.join(' && ')})` : items[0]!)
      }
      if (group.any !== undefined) {
        const items = group.any.map((token) => `ARRAYINCLUDES(${subjectVar}.${field}, '${token}')`)
        const anyExpr = items.length === 0 ? 'false' : items.length > 1 ? `(${items.join(' || ')})` : items[0]!
        groupParts.push(anyExpr)
      }
      if (!groupParts.length) invalid(`${path}.${field}`)
      groups.push(groupParts.length > 1 ? groupParts.map(groupExpr).join(' && ') : groupParts[0]!)
    }
    if (groups.length > 0) {
      const joiner = mode === 'all' ? ' && ' : ' || '
      parts.push(groups.length > 1 ? groups.map(groupExpr).join(joiner) : groups[0]!)
    }
  }

  const extraExpr = options.accessExpr !== undefined
    ? assertSafeAccessExpr(options.accessExpr, `${path}.accessExpr`)
    : accessStringExpr
  if (extraExpr !== undefined) {
    parts.push(extraExpr)
  }

  if (!parts.length) invalid(path)
  return parts.length === 1 ? parts[0]! : parts.join(' && ')
}

/** 把规则编译为原生 Vamis 表达式字符串（供 visibleOn / disabledOn 或 evalExpression 直接求值）。 */
export function compileAccessExpr(
  rule: ProAccessRuleInput,
  subjectVar = 'accessSubject',
  options: { rules?: Record<string, ProAccessRule>; accessExpr?: string; path?: string } = {},
): string {
  return buildAccessExpr(rule, {
    rules: options.rules,
    subjectVar,
    accessExpr: options.accessExpr,
    path: options.path ?? 'access',
  })
}

function includesAll(subjectValues: unknown, expected: readonly string[]): boolean {
  const list = Array.isArray(subjectValues) ? subjectValues : []
  return expected.every((v) => list.includes(v))
}

function includesAny(subjectValues: unknown, expected: readonly string[]): boolean {
  const list = Array.isArray(subjectValues) ? subjectValues : []
  return expected.some((v) => list.includes(v))
}

function evalListGroup(group: ParsedListGroup, subjectValues: unknown): boolean {
  if (group.all !== undefined && !includesAll(subjectValues, group.all)) return false
  if (group.any !== undefined && !includesAny(subjectValues, group.any)) return false
  return true
}

export function evaluateAccessDetail(
  rule: ProAccessRuleInput,
  subject: ProAccessSubject,
  options: AccessEvalOptions = {},
): { allowed: boolean; reason?: string } {
  const path = options.path ?? 'access'
  const { rule: resolved, accessExpr } = resolveRuleInput(rule, options.rules, path)

  const groups: boolean[] = []
  if (resolved !== undefined) {
    const mode = resolved.mode ?? 'any'
    if (mode !== 'all' && mode !== 'any') invalid(`${path}.mode`)
    const dimensionResults: boolean[] = []
    for (const field of ['codes', 'roles'] as const) {
      const spec = resolved[field]
      if (spec === undefined) continue
      const parsed = parseListGroup(spec, `${path}.${field}`)
      dimensionResults.push(evalListGroup(parsed, field === 'codes' ? subject?.codes : subject?.roles))
    }
    if (dimensionResults.length > 0) {
      groups.push(mode === 'all' ? dimensionResults.every(Boolean) : dimensionResults.some(Boolean))
    } else if (options.accessExpr === undefined && accessExpr === undefined) {
      invalid(path)
    }
  }

  const finalAccessExpr = options.accessExpr !== undefined
    ? assertSafeAccessExpr(options.accessExpr, `${path}.accessExpr`)
    : accessExpr
  if (finalAccessExpr !== undefined) {
    const safeExpr = finalAccessExpr
    const ok = options.accessExprEvaluator
      ? Boolean(options.accessExprEvaluator(safeExpr, subject))
      : false
    groups.push(ok)
  }

  if (!groups.length) invalid(path)
  const allowed = groups.every(Boolean)
  return allowed ? { allowed: true } : { allowed: false, reason: 'Pro.access.denied' }
}

/** 纯 TS 主体判权（codes/roles 规则），返回布尔值。 */
export function evaluateAccess(
  rule: ProAccessRuleInput,
  subject: ProAccessSubject,
  options: AccessEvalOptions = {},
): boolean {
  return evaluateAccessDetail(rule, subject, options).allowed
}

export interface ProjectAccessOnNodeOptions {
  access?: ProAccessRuleInput
  accessExpr?: string
  rules?: Record<string, ProAccessRule>
  subject?: ProAccessSubject
  accessExprEvaluator?: (expr: string, subject: ProAccessSubject) => boolean
  subjectVar?: string
  onDeny?: ProAccessOnDeny
  fallback?: Record<string, unknown>
  position?: 'node' | 'menu'
  path?: string
}

function looksLikeRule(value: Record<string, unknown>): boolean {
  return 'codes' in value || 'roles' in value || 'mode' in value
}

function normalizeNodeOptions(
  optionsOrAccess?: ProjectAccessOnNodeOptions | ProAccessRule | string,
  onDeny?: ProAccessOnDeny,
  fallback?: Record<string, unknown>,
): ProjectAccessOnNodeOptions {
  if (optionsOrAccess === undefined) return { onDeny, fallback }
  if (typeof optionsOrAccess === 'string') return { access: optionsOrAccess, onDeny, fallback }
  if (onDeny !== undefined || fallback !== undefined) {
    return { access: optionsOrAccess as ProAccessRule, onDeny, fallback }
  }
  if (!('access' in optionsOrAccess || 'accessExpr' in optionsOrAccess || 'position' in optionsOrAccess) && looksLikeRule(optionsOrAccess as Record<string, unknown>)) {
    return { access: optionsOrAccess as ProAccessRule }
  }
  return optionsOrAccess as ProjectAccessOnNodeOptions
}

function cloneJson<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneJson(item)) as T
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = cloneJson(v)
    return out as T
  }
  return value
}

/**
 * amis-formula 解析器对裸 `(标识符)` 分组会误判为参数列表（arg-list unkown），
 * 这里仅对复合运算片段包外层括号，标识符/点路径/单层函数调用/`!(...)` 原样拼接。
 */
function groupExpr(expr: string): string {
  const t = expr.trim()
  if (/^[A-Za-z_$][\w$.]*$/.test(t)) return t
  if (t.startsWith('!(') && t.endsWith(')')) return t
  if (/^[A-Za-z_$][\w$]*\(.*\)$/.test(t) && !t.includes(' && ') && !t.includes(' || ')) return t
  return `(${t})`
}

function notExpr(expr: string): string {
  const g = groupExpr(expr)
  return `!${g}`
}

function andExpr(left: string | undefined, right: string): string {
  const rightGrouped = groupExpr(right)
  if (left && left.trim()) return `${groupExpr(left)} && ${rightGrouped}`
  return rightGrouped
}

function orExpr(left: string | undefined, right: string): string {
  const rightGrouped = groupExpr(right)
  if (left && left.trim()) return `${groupExpr(left)} || ${rightGrouped}`
  return rightGrouped
}

/**
 * 四态 onDeny 到原生节点属性的纯映射：
 * - menu 位置：hide 标 visible:false，forbidden/fallback 保留可见，disable 抛 INVALID_ACCESS_RULE。
 * - 普通节点位置：返回节点副本或 fallback 互斥兄弟二元数组（不修改入参）。
 */
export function projectAccessOnNode(
  node: Record<string, unknown>,
  optionsOrAccess?: ProjectAccessOnNodeOptions | ProAccessRule | string,
  onDeny?: ProAccessOnDeny,
  fallback?: Record<string, unknown>,
): Record<string, unknown> | Array<Record<string, unknown>> {
  if (!isPlainObject(node)) invalid('node')
  const options = normalizeNodeOptions(optionsOrAccess, onDeny, fallback)
  const path = options.path ?? 'access'
  const position = options.position ?? 'node'

  const clean: Record<string, unknown> = { ...node }
  const rawAccess = options.access !== undefined ? options.access : (clean.access as ProAccessRuleInput | undefined)
  const rawAccessExpr = options.accessExpr !== undefined ? options.accessExpr : (clean.accessExpr as string | undefined)
  const rawOnDeny = options.onDeny !== undefined
    ? options.onDeny
    : (clean.accessOnDeny as ProAccessOnDeny | undefined)
  delete clean.access
  delete clean.accessExpr
  delete clean.accessOnDeny

  const denyPolicy = validateOnDeny(rawOnDeny ?? 'hide', `${path}.onDeny`)

  if (position === 'menu') {
    if (denyPolicy === 'disable') {
      invalid(`${path}.onDeny`, '菜单不支持 disable 拒绝策略，请改用 forbidden')
    }
    if (rawAccess === undefined && rawAccessExpr === undefined) return clean
    if (options.subject) {
      const allowed = rawAccess !== undefined
        ? evaluateAccess(rawAccess, options.subject, {
            rules: options.rules,
            path,
            accessExpr: rawAccessExpr,
            accessExprEvaluator: options.accessExprEvaluator,
          })
        : (options.accessExprEvaluator && rawAccessExpr
            ? Boolean(options.accessExprEvaluator(assertSafeAccessExpr(rawAccessExpr, path), options.subject))
            : false)
      if (!allowed && denyPolicy === 'hide') clean.visible = false
    } else if (denyPolicy === 'hide') {
      clean.visible = false
    }
    return clean
  }

  if (rawAccess === undefined && rawAccessExpr === undefined) return clean

  const allowedExpr = buildAccessExpr(rawAccess, {
    rules: options.rules,
    subjectVar: options.subjectVar ?? 'accessSubject',
    accessExpr: rawAccessExpr,
    path,
  })
  const deniedExpr = notExpr(allowedExpr)

  if (denyPolicy === 'disable' || denyPolicy === 'forbidden') {
    const prevDisabledOn = typeof clean.disabledOn === 'string' ? clean.disabledOn : undefined
    clean.disabledOn = orExpr(prevDisabledOn, deniedExpr)
    return clean
  }

  const prevVisibleOn = typeof clean.visibleOn === 'string' && clean.visibleOn.trim()
    ? clean.visibleOn.trim()
    : (clean.visible === false ? 'false' : undefined)
  delete clean.visible

  if (denyPolicy === 'hide') {
    clean.visibleOn = andExpr(prevVisibleOn, allowedExpr)
    return clean
  }

  const allowedVisible = andExpr(prevVisibleOn, allowedExpr)
  const deniedVisible = andExpr(prevVisibleOn, deniedExpr)
  const fallbackSchema = cloneJson(options.fallback ?? { type: 'tpl', tpl: 'Pro.access.denied' })
  if (typeof fallbackSchema.type !== 'string' || !fallbackSchema.type) fallbackSchema.type = 'tpl'
  const fbPrevVisible = typeof fallbackSchema.visibleOn === 'string' && fallbackSchema.visibleOn.trim()
    ? fallbackSchema.visibleOn.trim()
    : undefined
  delete fallbackSchema.hiddenOn
  fallbackSchema.visibleOn = andExpr(fbPrevVisible, deniedVisible)
  return [{ ...clean, visibleOn: allowedVisible }, fallbackSchema]
}

const SCHEMA_CHILD_KEYS = new Set([
  'body', 'children', 'columns', 'buttons', 'actions', 'items', 'steps', 'tabs',
  'toolbar', 'filter', 'filterSchema', 'panel', 'left', 'right', 'header', 'footer',
  'aside', 'tree', 'table', 'detail', 'asideBefore', 'asideAfter', 'asideHeader', 'asideFooter',
])

export interface CompileNodeAccessOptions {
  rules?: Record<string, ProAccessRule>
  defaultOnDeny?: ProAccessOnDeny
  fallback?: Record<string, unknown>
  subjectVar?: string
  path?: string
}

/**
 * 深度遍历 Schema 树，把业务节点上的 `access` / `accessExpr` / `accessOnDeny`
 * 编译为底座原生 `visibleOn` / `disabledOn` / 兄弟 fallback 节点；只进入 Schema 子键，跳过 data/props 等纯数据键。
 */
export function compileNodeAccessInSchema<T>(
  root: T,
  options: CompileNodeAccessOptions = {},
): T {
  const basePath = options.path ?? 'schema'

  function visit(value: unknown, path: string, inSchemaSlot: boolean): unknown {
    if (Array.isArray(value)) {
      if (!inSchemaSlot) {
        return value.map((item, i) => visit(item, `${path}[${i}]`, false))
      }
      const out: unknown[] = []
      value.forEach((item, i) => {
        const visited = visit(item, `${path}[${i}]`, true)
        if (Array.isArray(visited)) out.push(...visited)
        else out.push(visited)
      })
      return out
    }
    if (!isPlainObject(value)) return value

    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value)) {
      const isSlot = SCHEMA_CHILD_KEYS.has(key)
      const childResult = visit(val, `${path}.${key}`, isSlot)
      out[key] = isSlot && !Array.isArray(val) && Array.isArray(childResult)
        ? { type: 'wrapper', body: childResult }
        : childResult
    }

    if (inSchemaSlot && (out.access !== undefined || out.accessExpr !== undefined || out.accessOnDeny !== undefined)) {
      if (out.access === undefined && out.accessExpr === undefined) {
        delete out.accessOnDeny
        return out
      }
      const nodeOnDeny = (out.accessOnDeny as ProAccessOnDeny | undefined) ?? options.defaultOnDeny ?? 'hide'
      return projectAccessOnNode(out, {
        access: out.access as ProAccessRuleInput | undefined,
        accessExpr: out.accessExpr as string | undefined,
        rules: options.rules,
        subjectVar: options.subjectVar,
        onDeny: nodeOnDeny,
        fallback: options.fallback,
        path,
      })
    }
    return out
  }

  return visit(root, basePath, true) as T
}
