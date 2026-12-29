import type { ApiObject, SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'

/**
 * Pro 菜单转场模式纯函数模块（零 Vue / DOM / core 运行时依赖，纯 JSON 进纯 JSON 出）。
 *
 * 核心边界：`extend.type` 属于业务菜单数据字段，仅作为默认转场判定条件；`condition` 可覆盖为业务公式表达式。
 * 运行时由 `pro-admin`（renderers 层）注入 core 的 `evalExpression` / `filterTpl` 走完整公式能力；
 * 包根纯函数在未注入求值器时内置零依赖的 `${路径}` 插值与常用比较子集，保证默认 `extend.type` 判定与路径插值行为一致。
 */

export interface ProMenuTransitionConfig {
  /** 转场容器判定条件表达式，默认判业务节点 `extend.type` 为 `'3'`（兼容数字 3）。 */
  condition?: string
  /** 按钮权限节点过滤条件表达式，默认判 `extend.type` 为 `'2'`（按钮节点不生成菜单页面）。 */
  buttonCondition?: string
  /** 业务子级数组字段名，默认 `'children'`。 */
  childrenField?: string
  /** 业务扩展元数据字段名，默认 `'extend'`（业务权限节点的元数据对象）。 */
  metaField?: string
  /** 菜单标题字段名，默认 `'title'`（依次回退 `label`、`meta.name`、`name`）。 */
  labelField?: string
  /** 路由地址字段名（从 `meta` 或节点读取），默认 `'routePath'`（回退 `path`、`url`）。 */
  urlField?: string
  /** 菜单显隐布尔字段名（从 `meta` 或节点读取，`false` 表示菜单隐藏），默认 `'visibleFlag'`（回退 `visible`）。 */
  visibleField?: string
  /** 页面 Schema 异步加载接口模板（字符串或 ApiObject，支持 `${code}` / `${key}` / `${routePath}` / `${meta.xxx}` 等插值）；配置后优先于内联 `schema`。 */
  pageSchemaApi?: string | ApiObject
  /** 场景标题模板/表达式（如 `'${query.projectName}'` 或 `'title'`），缺省回退 `query.projectName` → 场景节点标题。 */
  titleExpr?: string
  /** 返回行为：`'root'`（默认，回平台主菜单并跳顶级父页）或 `'parent'`（多层转场时逐层返回上一层）。 */
  backMode?: 'root' | 'parent'
  /** 返回按钮文案（支持词包 key，默认 `'Pro.transition.backToParent'`）。 */
  backLabel?: string
  /** 转场态是否显示场景标题行，默认 `true`。 */
  showContextTitle?: boolean
  /** 转场态面包屑是否保留首页项，默认 `false`（输出「项目管理 / 设备管理」样式）。 */
  showBreadcrumbHome?: boolean
  /** 图标字段名，默认 `'icon'`（从节点或 `meta` 读取，支持点路径如 `'extend.icon'`）。 */
  iconField?: string
  /** 图标值映射表：把业务下发的图标枚举 key（如 `'icon-project'`）映射为图标 class 或图片 URL（映射为空串表示隐藏图标）；未命中原样透传。 */
  iconMap?: Record<string, string>
}

export interface ProMenuSourceOptions {
  /** 菜单接口数据结构：`'pages'`（已接近 app.pages 菜单节点）或 `'tree'`（业务权限树节点，含 `extend` 元数据）。 */
  format?: 'pages' | 'tree'
  /** 从菜单接口 `result.data` 中提取菜单数组的点路径（默认 `result.data` 为数组直接用，否则回退 `result.data.data` 数组）。 */
  dataPath?: string
  /** 页面 Schema 接口模板（优先级高于 `menuTransition.pageSchemaApi`）。 */
  pageSchemaApi?: string | ApiObject
  childrenField?: string
  metaField?: string
  labelField?: string
  urlField?: string
  visibleField?: string
  iconField?: string
  /** 图标值映射表（优先级高于 `menuTransition.iconMap`）。 */
  iconMap?: Record<string, string>
}

export interface NormalizedProMenuTransition {
  condition: string
  buttonCondition: string
  childrenField: string
  metaField: string
  labelField: string
  urlField: string
  visibleField: string
  iconField: string
  iconMap?: Record<string, string>
  pageSchemaApi?: string | ApiObject
  titleExpr?: string
  backMode: 'root' | 'parent'
  backLabel: string
  showContextTitle: boolean
  showBreadcrumbHome: boolean
}

export interface NormalizedProMenuSource {
  format: 'pages' | 'tree'
  dataPath: string
  pageSchemaApi?: string | ApiObject
  childrenField?: string
  metaField?: string
  labelField?: string
  urlField?: string
  visibleField?: string
  iconField?: string
  iconMap?: Record<string, string>
}

export type ProExpressionEvaluator = (expr: string, data: Record<string, unknown>) => unknown
export type ProTemplateRenderer = (tpl: string, data: Record<string, unknown>) => string

export interface ProMenuRuntimeHelpers {
  evaluateExpression?: ProExpressionEvaluator
  renderTemplate?: ProTemplateRenderer
}

export interface BusinessMenuEntry {
  key: string
  label: string
  icon?: string
  /** 业务声明的路由段（容器可为空）。 */
  rawUrl: string
  /** 解析后的完整路由基准（容器为父链基准；普通页为完整路由路径）。 */
  fullUrl: string
  /** 是否参与当前路由精确/参数模式匹配（非按钮、非转场容器且有 fullUrl；含菜单隐藏页）。 */
  canMatch: boolean
  isButton: boolean
  isTransition: boolean
  visibleInMenu: boolean
  parentKey: string | null
  depth: number
  /** 原始业务节点引用，仅保留在运行态索引内用于条件/标题求值，绝不写入内层 app Schema。 */
  bizNode: Record<string, unknown>
  meta: Record<string, unknown>
}

export interface BusinessMenuIndex {
  entries: Record<string, BusinessMenuEntry>
  rootKeys: string[]
  orderedKeys: string[]
}

export interface CompiledBusinessMenu {
  pages: Array<Record<string, unknown>>
  index: BusinessMenuIndex
}

export interface ProMenuTransitionState {
  active: boolean
  /** 外层到内层的转场容器 entry keys。 */
  stack: string[]
  sceneKey: string | null
  matchedKey: string | null
  sceneTitle: string
  backPath: string
  breadcrumbAnchorKey: string | null
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function cloneJson<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => cloneJson(v)) as unknown as T
  if (isPlain(value)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = cloneJson(v)
    return out as T
  }
  return value
}

function fail(path: string): never {
  throw new ProCompileError('INVALID_SHELL_CONFIG', path)
}

function asNonEmptyStr(v: unknown): string | undefined {
  return typeof v === 'string' && v !== '' ? v : undefined
}

function readStr(raw: Record<string, unknown>, key: string): string | undefined {
  return asNonEmptyStr(raw[key])
}

function readBoolFalse(raw: Record<string, unknown>, meta: Record<string, unknown>, field: string): boolean {
  if (raw.visible === false) return true
  if (raw[field] === false) return true
  if (meta[field] === false) return true
  return false
}

function readFieldByPath(source: unknown, path: string): unknown {
  if (!path) return undefined
  if (source && typeof source === 'object' && Object.prototype.hasOwnProperty.call(source, path)) {
    return (source as Record<string, unknown>)[path]
  }
  let cur: unknown = source
  for (const seg of path.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[seg]
  }
  return cur
}

function fallbackTemplate(tpl: string, data: Record<string, unknown>): string {
  return tpl.replace(/\$\{\s*([^{}]+?)\s*\}/g, (_m, expr: string) => {
    const v = readFieldByPath(data, expr.trim())
    return v == null ? '' : String(v)
  })
}

function fallbackCompare(leftRaw: unknown, op: string, rightRaw: unknown): boolean {
  const left = leftRaw
  let right: unknown = rightRaw
  if (typeof right === 'string' && right.length >= 2 && ((right[0] === '"' && right[right.length - 1] === '"') || (right[0] === "'" && right[right.length - 1] === "'"))) {
    right = right.slice(1, -1)
  } else if (right === 'true') right = true
  else if (right === 'false') right = false
  else if (typeof right === 'string' && right.trim() !== '' && Number.isFinite(Number(right))) right = Number(right)
  if (op === '==') {
    if (typeof left === 'number' || typeof right === 'number') {
      if (typeof left === 'string' && left.trim() === '') return false
      return Number(left) === Number(right)
    }
    return left === right
  }
  return left !== right
}

function fallbackEvalSimple(expr: string, data: Record<string, unknown>): unknown {
  const orParts = expr.split(/\s*\|\|\s*/).map((s) => s.trim()).filter(Boolean)
  if (orParts.length > 1) return orParts.some((part) => Boolean(fallbackEvalSimple(part, data)))
  const andParts = expr.split(/\s*&&\s*/).map((s) => s.trim()).filter(Boolean)
  if (andParts.length > 1) return andParts.every((part) => Boolean(fallbackEvalSimple(part, data)))
  const cmp = /^\(?\s*([A-Za-z_$][\w$.]*)\s*(==|!=)\s*(\S+?)\s*\)?$/.exec(expr)
  if (cmp) return fallbackCompare(readFieldByPath(data, cmp[1]), cmp[2], cmp[3])
  return readFieldByPath(data, expr.trim())
}

function normalizeIconMapOption(input: unknown, path: string): Record<string, string> | undefined {
  if (input === undefined) return undefined
  if (!isPlain(input)) fail(path)
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(input)) {
    if (typeof v !== 'string') fail(`${path}.${k}`)
    out[k] = v
  }
  return out
}

export function normalizeProMenuTransition(
  input: boolean | ProMenuTransitionConfig | undefined,
  path = 'menuTransition',
): NormalizedProMenuTransition | null {
  if (input === undefined || input === false) return null
  if (input !== true && !isPlain(input)) fail(path)
  const raw = input === true ? {} : (input as Record<string, unknown>)
  const backMode = raw.backMode === undefined ? 'root' : raw.backMode
  if (backMode !== 'root' && backMode !== 'parent') fail(`${path}.backMode`)
  const optStr = (key: string): string | undefined => {
    if (raw[key] === undefined) return undefined
    if (typeof raw[key] !== 'string' || !String(raw[key]).trim()) fail(`${path}.${key}`)
    return String(raw[key])
  }
  const optField = (key: string, def: string, allowEmpty: boolean): string => {
    if (raw[key] === undefined) return def
    if (typeof raw[key] !== 'string' || (!allowEmpty && !raw[key].trim())) fail(`${path}.${key}`)
    return raw[key] as string
  }
  const optBool = (key: string, def: boolean): boolean => {
    if (raw[key] === undefined) return def
    if (typeof raw[key] !== 'boolean') fail(`${path}.${key}`)
    return raw[key]
  }
  const pageSchemaApi = raw.pageSchemaApi
  if (pageSchemaApi !== undefined && typeof pageSchemaApi !== 'string' && !isPlain(pageSchemaApi)) {
    fail(`${path}.pageSchemaApi`)
  }
  const iconMap = normalizeIconMapOption(raw.iconMap, `${path}.iconMap`)
  return {
    condition: optStr('condition') ?? DEFAULT_PRO_TRANSITION_CONDITION,
    buttonCondition: optStr('buttonCondition') ?? DEFAULT_PRO_BUTTON_CONDITION,
    childrenField: optField('childrenField', 'children', false),
    metaField: optField('metaField', 'extend', true),
    labelField: optField('labelField', 'title', false),
    urlField: optField('urlField', 'routePath', false),
    visibleField: optField('visibleField', 'visibleFlag', false),
    iconField: optField('iconField', 'icon', false),
    ...(iconMap !== undefined ? { iconMap } : {}),
    ...(pageSchemaApi !== undefined ? { pageSchemaApi: cloneJson(pageSchemaApi as string | ApiObject) } : {}),
    ...(optStr('titleExpr') !== undefined ? { titleExpr: optStr('titleExpr') } : {}),
    backMode,
    backLabel: optStr('backLabel') ?? 'Pro.transition.backToParent',
    showContextTitle: optBool('showContextTitle', true),
    showBreadcrumbHome: optBool('showBreadcrumbHome', false),
  }
}

export function normalizeProMenuSource(
  input: ProMenuSourceOptions | undefined,
  transitionEnabled: boolean,
  path = 'menuOptions',
): NormalizedProMenuSource {
  if (input !== undefined && !isPlain(input)) fail(path)
  const raw = (input || {}) as Record<string, unknown>
  const format = raw.format === undefined ? (transitionEnabled ? 'tree' : 'pages') : raw.format
  if (format !== 'pages' && format !== 'tree') fail(`${path}.format`)
  if (raw.dataPath !== undefined && typeof raw.dataPath !== 'string') fail(`${path}.dataPath`)
  const pageSchemaApi = raw.pageSchemaApi
  if (pageSchemaApi !== undefined && typeof pageSchemaApi !== 'string' && !isPlain(pageSchemaApi)) {
    fail(`${path}.pageSchemaApi`)
  }
  const out: NormalizedProMenuSource = {
    format,
    dataPath: typeof raw.dataPath === 'string' ? raw.dataPath : '',
    ...(pageSchemaApi !== undefined ? { pageSchemaApi: cloneJson(pageSchemaApi as string | ApiObject) } : {}),
  }
  for (const key of ['childrenField', 'metaField', 'labelField', 'urlField', 'visibleField', 'iconField'] as const) {
    if (raw[key] !== undefined) {
      if (typeof raw[key] !== 'string' || (key !== 'metaField' && !(raw[key] as string).trim())) fail(`${path}.${key}`)
      out[key] = raw[key] as string
    }
  }
  const iconMap = normalizeIconMapOption(raw.iconMap, `${path}.iconMap`)
  if (iconMap !== undefined) out.iconMap = iconMap
  return out
}

export const DEFAULT_PRO_TRANSITION_CONDITION = 'extend.type == "3"'
export const DEFAULT_PRO_BUTTON_CONDITION = 'extend.type == "2"'

export function extractMenuArrayFromData(data: unknown, dataPath = ''): unknown[] | null {
  if (Array.isArray(data)) return data
  if (dataPath && isPlain(data)) {
    const v = readFieldByPath(data, dataPath)
    return Array.isArray(v) ? v : null
  }
  if (isPlain(data) && Array.isArray(data.data)) return data.data
  return null
}

function joinMenuUrl(parent: string, raw: string): string {
  if (!raw) return parent
  if (raw.startsWith('/')) return raw
  if (!parent) return `/${raw}`.replace(/^\/+/, '/')
  return `${parent.replace(/\/+$/, '')}/${raw}`.replace(/\/{2,}/g, '/')
}

/** 路由模式匹配（支持 `:param` 段），与 core `appMatchPath` 语义一致。 */
export function matchMenuRoutePattern(pattern: string, path: string): Record<string, string> | null {
  const p = String(pattern || '').split('?')[0].replace(/\/+$/, '') || '/'
  const c = String(path || '').split('?')[0].replace(/\/+$/, '') || '/'
  if (p === c) return {}
  const pp = p.split('/').filter(Boolean)
  const cp = c.split('/').filter(Boolean)
  if (pp.length !== cp.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < pp.length; i++) {
    const seg = pp[i]!
    if (seg.startsWith(':')) {
      if (!cp[i]) return null
      try {
        params[seg.slice(1)] = decodeURIComponent(cp[i]!)
      } catch {
        params[seg.slice(1)] = cp[i]!
      }
      continue
    }
    if (seg !== cp[i]) return null
  }
  return params
}

function evalConditionSafe(
  expr: string,
  node: Record<string, unknown>,
  meta: Record<string, unknown>,
  helpers: ProMenuRuntimeHelpers,
  fallbackMetaField: string,
): boolean {
  const ctx: Record<string, unknown> = { ...node }
  if (fallbackMetaField && !ctx[fallbackMetaField]) ctx[fallbackMetaField] = meta
  try {
    if (helpers.evaluateExpression) return Boolean(helpers.evaluateExpression(expr, ctx))
    return Boolean(fallbackEvalSimple(expr, ctx))
  } catch {
    return false
  }
}

function renderTplSafe(
  tpl: string,
  ctx: Record<string, unknown>,
  helpers: ProMenuRuntimeHelpers,
): string {
  try {
    if (helpers.renderTemplate) return String(helpers.renderTemplate(tpl, ctx) ?? '')
    return fallbackTemplate(tpl, ctx)
  } catch {
    return ''
  }
}

function mapApiTemplateStrings(value: unknown, ctx: Record<string, unknown>, helpers: ProMenuRuntimeHelpers): unknown {
  if (typeof value === 'string') return renderTplSafe(value, ctx, helpers)
  if (Array.isArray(value)) return value.map((v) => mapApiTemplateStrings(v, ctx, helpers))
  if (isPlain(value)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = mapApiTemplateStrings(v, ctx, helpers)
    return out
  }
  return value
}

export function compileBusinessMenuTree(
  rawTree: unknown,
  options: {
    transition?: NormalizedProMenuTransition | null
    menu?: NormalizedProMenuSource
  } = {},
  helpers: ProMenuRuntimeHelpers = {},
): CompiledBusinessMenu {
  const menu = options.menu ?? normalizeProMenuSource(undefined, Boolean(options.transition))
  const transition = options.transition ?? null
  const childrenField = menu.childrenField ?? transition?.childrenField ?? 'children'
  const metaField = menu.metaField ?? transition?.metaField ?? (menu.format === 'tree' ? 'extend' : '')
  const labelField = menu.labelField ?? transition?.labelField ?? (menu.format === 'tree' ? 'title' : 'label')
  const urlField = menu.urlField ?? transition?.urlField ?? (menu.format === 'tree' ? 'routePath' : 'url')
  const visibleField = menu.visibleField ?? transition?.visibleField ?? 'visibleFlag'
  const iconField = menu.iconField ?? transition?.iconField ?? 'icon'
  const iconMap = menu.iconMap ?? transition?.iconMap
  const nodes = Array.isArray(rawTree) ? rawTree : rawTree == null ? [] : [rawTree]
  const entries: Record<string, BusinessMenuEntry> = {}
  const rootKeys: string[] = []
  const orderedKeys: string[] = []
  let seq = 0

  const buildLevel = (list: unknown[], parentKey: string | null, parentBaseUrl: string, depth: number): {
    pages: Array<Record<string, unknown>>
    keys: string[]
  } => {
    const pages: Array<Record<string, unknown>> = []
    const keys: string[] = []
    for (const item of list) {
      if (!isPlain(item)) continue
      const meta = metaField
        ? (isPlain(item[metaField]) ? (item[metaField] as Record<string, unknown>) : {})
        : item
      const metaForTransition = isPlain(item.extend) ? item.extend : meta

      const isButton = transition
        ? evalConditionSafe(transition.buttonCondition, { ...item, extend: metaForTransition }, meta, helpers, 'extend')
        : false
      if (isButton) continue

      const isTransition = transition
        ? evalConditionSafe(transition.condition, { ...item, extend: metaForTransition }, meta, helpers, 'extend')
        : false

      const label =
        readStr(item, labelField) ||
        readStr(item, 'label') ||
        readStr(item, 'title') ||
        readStr(meta, 'name') ||
        readStr(meta, 'title') ||
        readStr(item, 'name') ||
        ''
      const rawIcon =
        (iconField ? asNonEmptyStr(readFieldByPath(item, iconField)) : undefined) ||
        (iconField ? asNonEmptyStr(readFieldByPath(meta, iconField)) : undefined) ||
        readStr(meta, 'icon')
      const hasMapped = Boolean(rawIcon && iconMap && Object.prototype.hasOwnProperty.call(iconMap, rawIcon))
      const icon = (hasMapped ? iconMap![rawIcon!] : rawIcon) || undefined

      let rawUrl = ''
      if (menu.format === 'pages') rawUrl = readStr(item, 'url') || readStr(meta, urlField) || ''
      else {
        rawUrl =
          readStr(meta, urlField) ||
          readStr(item, urlField) ||
          readStr(meta, 'path') ||
          readStr(item, 'path') ||
          readStr(item, 'url') ||
          ''
      }
      const parentFullBase = parentKey ? (entries[parentKey]?.fullUrl || parentBaseUrl) : parentBaseUrl
      const joined = joinMenuUrl(parentFullBase, rawUrl)
      // 转场容器自身不作为可点页面 url 写入 pages（避免与父页同 path 或生成空页面路由），但记录其 fullUrl 供标题/返回参考。
      const fullUrl = isTransition ? (joined || parentFullBase) : (rawUrl ? joined : '')

      const key = `pm_${++seq}`
      const visibleInMenu = !readBoolFalse(item, meta, visibleField)

      const entry: BusinessMenuEntry = {
        key,
        label,
        ...(icon ? { icon } : {}),
        rawUrl: isTransition ? '' : rawUrl,
        fullUrl,
        canMatch: !isTransition && Boolean(fullUrl),
        isButton: false,
        isTransition,
        visibleInMenu,
        parentKey,
        depth,
        bizNode: item,
        meta,
      }
      entries[key] = entry
      keys.push(key)
      orderedKeys.push(key)

      const childList = Array.isArray(item[childrenField]) ? (item[childrenField] as unknown[]) : []
      const builtChildren = buildLevel(childList, key, fullUrl || parentFullBase, depth + 1)

      const page: Record<string, unknown> = menu.format === 'pages'
        ? (() => {
            const base = cloneJson(item) as Record<string, unknown>
            delete base.children
            delete base.extend
            delete base.meta
            return { ...base, name: key, label }
          })()
        : { name: key, label }
      if (icon) page.icon = icon
      else if (hasMapped) delete page.icon
      if (!isTransition && fullUrl) page.url = fullUrl
      const schemaApiTpl = menu.pageSchemaApi ?? transition?.pageSchemaApi
      if (!isTransition) {
        const tplCtx: Record<string, unknown> = {
          ...item,
          ...(isPlain(item.extend) ? { extend: item.extend } : {}),
          meta,
          code: item.key ?? meta.code,
          key: item.key ?? meta.code ?? key,
          id: item.id ?? meta.id,
          title: label,
          label,
          routePath: fullUrl,
          url: fullUrl,
          component: meta.component ?? item.component ?? '',
        }
        if (schemaApiTpl !== undefined) {
          const mapped = typeof schemaApiTpl === 'string'
            ? renderTplSafe(schemaApiTpl, tplCtx, helpers)
            : mapApiTemplateStrings(schemaApiTpl, tplCtx, helpers)
          page.schemaApi = mapped
          delete page.schema
        } else if (item.schema !== undefined) {
          page.schema = cloneJson(item.schema)
        } else if (item.schemaApi !== undefined) {
          page.schemaApi = cloneJson(item.schemaApi)
        }
        if (typeof item.redirect === 'string' && item.redirect) page.redirect = item.redirect
        else if (typeof meta.redirect === 'string' && meta.redirect) page.redirect = meta.redirect
      }
      if (!visibleInMenu) page.visible = false
      if (builtChildren.pages.length) page.children = builtChildren.pages
      pages.push(page)
    }
    return { pages, keys }
  }

  const built = buildLevel(nodes, null, '', 0)
  rootKeys.push(...built.keys)
  return { pages: built.pages, index: { entries, rootKeys, orderedKeys } }
}

function walkParents(index: BusinessMenuIndex, key: string | null): BusinessMenuEntry[] {
  const out: BusinessMenuEntry[] = []
  let cur = key ? index.entries[key] : undefined
  while (cur) {
    out.push(cur)
    cur = cur.parentKey ? index.entries[cur.parentKey] : undefined
  }
  return out
}

function firstVisiblePageUrl(index: BusinessMenuIndex, entry: BusinessMenuEntry): string {
  const queue: BusinessMenuEntry[] = [entry]
  const seen = new Set<string>()
  while (queue.length) {
    const cur = queue.shift()!
    if (seen.has(cur.key)) continue
    seen.add(cur.key)
    if (cur.key !== entry.key && cur.canMatch && cur.visibleInMenu) return cur.fullUrl
    for (const k of Object.keys(index.entries)) {
      if (index.entries[k]?.parentKey === cur.key) queue.push(index.entries[k]!)
    }
  }
  for (const k of index.orderedKeys) {
    const e = index.entries[k]
    if (e && e.canMatch && e.visibleInMenu && isDescendant(index, e.key, entry.key)) return e.fullUrl
  }
  return ''
}

function isDescendant(index: BusinessMenuIndex, key: string, ancestorKey: string): boolean {
  if (key === ancestorKey) return false
  let cur = index.entries[key]
  while (cur && cur.parentKey) {
    if (cur.parentKey === ancestorKey) return true
    cur = index.entries[cur.parentKey]
  }
  return false
}

export function resolveMenuTransition(
  index: BusinessMenuIndex,
  currentPath: string,
  query: Record<string, unknown> = {},
  data: Record<string, unknown> = {},
  config: NormalizedProMenuTransition,
  helpers: ProMenuRuntimeHelpers = {},
  fallbackBackPath = '/',
  contextCache?: Map<string, Record<string, string>>,
): ProMenuTransitionState {
  let matched: BusinessMenuEntry | undefined
  for (const key of index.orderedKeys) {
    const e = index.entries[key]
    if (e && e.canMatch && e.fullUrl && matchMenuRoutePattern(e.fullUrl, currentPath) !== null) {
      matched = e
      break
    }
  }
  if (!matched) {
    return { active: false, stack: [], sceneKey: null, matchedKey: null, sceneTitle: '', backPath: '', breadcrumbAnchorKey: null }
  }
  const parents = walkParents(index, matched.parentKey)
  const sceneAncestors = parents.filter((p) => p.isTransition).reverse()
  if (!sceneAncestors.length) {
    return { active: false, stack: [], sceneKey: null, matchedKey: matched.key, sceneTitle: '', backPath: '', breadcrumbAnchorKey: null }
  }

  const stack = sceneAncestors.map((s) => s.key)
  const sceneNode = sceneAncestors[sceneAncestors.length - 1]!

  const cacheKey = stack.join('>')
  const nonEmptyCur: Record<string, string> = {}
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && String(v) !== '') nonEmptyCur[k] = String(v)
  }
  const cached = contextCache?.get(cacheKey) || {}
  const effectiveQuery: Record<string, unknown> = { ...cached, ...nonEmptyCur }
  if (contextCache && Object.keys(nonEmptyCur).length) {
    contextCache.set(cacheKey, { ...cached, ...nonEmptyCur })
  }

  let sceneTitle = ''
  if (config.titleExpr) {
    const ctx = {
      ...effectiveQuery,
      query: effectiveQuery,
      params: data.params && typeof data.params === 'object' ? data.params : {},
      data,
      node: sceneNode.bizNode,
      extend: sceneNode.meta,
      meta: sceneNode.meta,
      title: sceneNode.label,
      label: sceneNode.label,
    }
    sceneTitle = config.titleExpr.includes('${')
      ? renderTplSafe(config.titleExpr, ctx, helpers).trim()
      : String(
          (helpers.evaluateExpression ? safeEval(helpers.evaluateExpression, config.titleExpr, ctx) : fallbackEvalSimple(config.titleExpr, ctx)) ?? '',
        ).trim()
  }
  if (!sceneTitle) sceneTitle = sceneNode.label

  let backPath = ''
  if (config.backMode === 'parent' && sceneAncestors.length >= 2) {
    const prevScene = sceneAncestors[sceneAncestors.length - 2]!
    backPath = firstVisiblePageUrl(index, prevScene) || prevScene.fullUrl || parentFullUrl(index, prevScene) || fallbackBackPath
  } else {
    const outerScene = sceneAncestors[0]!
    let top = outerScene
    while (top.parentKey && index.entries[top.parentKey]) top = index.entries[top.parentKey]!
    if (!top.isTransition && top.fullUrl && top.canMatch) backPath = top.fullUrl
    else backPath = parentFullUrl(index, outerScene) || firstVisiblePageUrl(index, top) || fallbackBackPath || '/'
  }

  // 面包屑上级代表：优先场景容器的非转场父级页面节点（如「项目管理」1110），回退可匹配的顶级祖先
  const chain = walkParents(index, sceneNode.parentKey)
  const nonSceneParent = chain.find((p) => !p.isTransition && p.canMatch && Boolean(p.fullUrl))
  const breadcrumbAnchorKey = nonSceneParent?.key || null

  return {
    active: true,
    stack,
    sceneKey: sceneNode.key,
    matchedKey: matched.key,
    sceneTitle,
    backPath: backPath || fallbackBackPath || '/',
    breadcrumbAnchorKey,
  }
}

function safeEval(fn: ProExpressionEvaluator, expr: string, data: Record<string, unknown>): unknown {
  try {
    return fn(expr, data)
  } catch {
    return undefined
  }
}

function parentFullUrl(index: BusinessMenuIndex, entry: BusinessMenuEntry): string {
  const chain = walkParents(index, entry.parentKey).reverse()
  for (const p of chain) {
    if (!p.isTransition && p.canMatch && p.fullUrl) return p.fullUrl
  }
  return ''
}

export function applyMenuTransitionToPages(
  pages: Array<Record<string, unknown>>,
  index: BusinessMenuIndex,
  state: ProMenuTransitionState,
): Array<Record<string, unknown>> {
  const desiredBreadcrumbKeys = new Set<string>()
  if (state.active && state.sceneKey) {
    if (state.breadcrumbAnchorKey) desiredBreadcrumbKeys.add(state.breadcrumbAnchorKey)
    if (state.matchedKey) {
      desiredBreadcrumbKeys.add(state.matchedKey)
      let cur = index.entries[state.matchedKey]
      while (cur && cur.parentKey && cur.parentKey !== state.sceneKey) {
        const p = index.entries[cur.parentKey]
        if (!p) break
        if (isDescendant(index, p.key, state.sceneKey) && !p.isTransition && p.canMatch && p.fullUrl) {
          desiredBreadcrumbKeys.add(p.key)
        }
        cur = p
      }
    }
  }

  const visit = (list: Array<Record<string, unknown>>): Array<Record<string, unknown>> =>
    list.map((raw) => {
      const item = { ...raw }
      delete item.hideInMenu
      const name = typeof item.name === 'string' ? item.name : ''
      const entry = name ? index.entries[name] : undefined
      if (Array.isArray(item.children)) item.children = visit(item.children as Array<Record<string, unknown>>)

      if (!state.active || !state.sceneKey) {
        if (entry?.isTransition) item.visible = false
        return item
      }

      const sceneKey = state.sceneKey
      const inSceneSubtree = entry ? (entry.key !== sceneKey && isDescendant(index, entry.key, sceneKey)) : false
      const isSceneSelf = entry ? entry.key === sceneKey : false
      const isSceneAncestor = entry ? entry.key !== sceneKey && isDescendant(index, sceneKey, entry.key) : false

      if (isSceneSelf || isSceneAncestor) {
        item.hideInMenu = true
        if (item.visible === false) delete item.visible
      } else if (inSceneSubtree) {
        // 保留场景子菜单原有的 visible（含隐藏页 visible:false 仍保留路由）
      } else {
        item.visible = false
      }

      if (!entry || !desiredBreadcrumbKeys.has(entry.key)) item.hideInBreadcrumb = true
      else delete item.hideInBreadcrumb
      return item
    })

  return visit(pages)
}

export function buildMenuTransitionAsideHeader(
  state: ProMenuTransitionState,
  config: NormalizedProMenuTransition,
  sceneIcon?: string,
): SchemaObject[] {
  const children: SchemaObject[] = []
  children.push({
    type: 'button',
    label: config.backLabel,
    level: 'primary',
    icon: 'fa fa-arrow-left',
    block: true,
    actionType: 'link',
    url: state.backPath,
    className: 'vamis-pro-scene-back',
  } as SchemaObject)
  if (config.showContextTitle && state.sceneTitle) {
    children.push({
      type: 'container',
      className: 'vamis-pro-scene-title',
      bodyClassName: 'vamis-pro-scene-title-body',
      body: [
        {
          type: 'icon',
          icon: sceneIcon || 'fa fa-folder-open',
          className: 'vamis-pro-scene-title-icon',
        } as SchemaObject,
        { type: 'tpl', tpl: state.sceneTitle, className: 'vamis-pro-scene-title-text' } as SchemaObject,
      ],
    } as SchemaObject)
  }
  return [
    {
      type: 'container',
      className: 'vamis-pro-scene-header',
      bodyClassName: 'vamis-pro-scene-header-body',
      body: children,
    } as SchemaObject,
  ]
}

export const PRO_RELOAD_MENUS_ACTION = 'proReloadMenus'
