import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import type { ProDisplayText } from '../locale'

/**
 * Pro 默认页面外壳（pageChrome）：
 * - `'blocks'`（默认）：Ant Design Pro 式分块页——灰画布、透明页头、独立白卡积木块、CRUD 筛选卡与表格卡分离；
 * - `'flat'`：连续白纸页外壳（保留原生 `page` 整页白底与标题分隔线，仅归入 Pro 壳灰画布留白）；
 * - `false`：不注入任何 Pro 外壳类，输出纯原生 `page` / `crud` 类结构。
 * 输出仍是 100% 普通原生 Schema（`page` / `panel` / `form` / `crud` / `grid` 等），用户可在实例化后自由改任意节点。
 */
export type ProPageChrome = 'blocks' | 'flat' | false

export type ProPageCardVariant = 'outlined' | 'borderless'
export type ProPageCardGutter = 'md' | 'lg' | 'xl'

/** 页面级外观修饰白名单（S4）：仅对 `pageChrome` 分块/整页外壳生效，默认全部不改变既有视觉。 */
export interface ProPageModifierOptions {
  /** 页头吸顶（CSS sticky）。 */
  fixedHeader?: boolean
  /** 卡片边框样式：`'outlined'`（默认有边框）| `'borderless'`（去边框、保留轻阴影与 1px 占位防抖动）。 */
  cardVariant?: ProPageCardVariant
  /** 分块间距档位：`'md'`（16px，默认）| `'lg'`（20px）| `'xl'`（24px）。 */
  cardGutter?: ProPageCardGutter
  /** 分块卡片标题下方是否显示分割线（默认 false）。 */
  cardHeaderBordered?: boolean
  /** 分块卡片悬浮时阴影浮起（默认 false）。 */
  cardHoverable?: boolean
}

const MODIFIER_CLASS_MAP: ReadonlyArray<readonly [keyof ProPageModifierOptions, string]> = [
  ['fixedHeader', 'vamis-pro-page--fixed-header'],
  ['cardHeaderBordered', 'vamis-pro-page--card-header-bordered'],
  ['cardHoverable', 'vamis-pro-page--card-hoverable'],
]

/** 校验页面修饰字段合法性（纯函数，非法抛 `ProCompileError`）。 */
export function validateProPageModifiers(options: Record<string, unknown>, path = ''): void {
  const keyPath = (key: string) => (path ? `${path}.${key}` : key)
  for (const key of ['fixedHeader', 'cardHeaderBordered', 'cardHoverable'] as const) {
    const v = options[key]
    if (v !== undefined && typeof v !== 'boolean') throw new ProCompileError('UNSUPPORTED_PATTERN', keyPath(key))
  }
  if (options.cardVariant !== undefined && options.cardVariant !== 'outlined' && options.cardVariant !== 'borderless') {
    throw new ProCompileError('UNSUPPORTED_PATTERN', keyPath('cardVariant'))
  }
  if (options.cardGutter !== undefined && options.cardGutter !== 'md' && options.cardGutter !== 'lg' && options.cardGutter !== 'xl') {
    throw new ProCompileError('UNSUPPORTED_PATTERN', keyPath('cardGutter'))
  }
}

/** 由修饰配置计算修饰类名（固定顺序、确定性）。 */
export function proPageModifierClasses(options: ProPageModifierOptions): string[] {
  const out: string[] = []
  for (const [key, cls] of MODIFIER_CLASS_MAP) {
    if (options[key] === true) out.push(cls)
  }
  if (options.cardVariant === 'borderless') out.push('vamis-pro-page--card-borderless')
  if (options.cardGutter === 'lg') out.push('vamis-pro-page--card-gutter-lg')
  else if (options.cardGutter === 'xl') out.push('vamis-pro-page--card-gutter-xl')
  return out
}

/** 在已编译 page 节点上追加修饰类（幂等去重、保留业务原有 className 顺序、不改入参）。 */
export function appendProPageModifierClasses(page: SchemaObject, classes: readonly string[]): SchemaObject {
  if (!classes.length) return page
  const kept = typeof page.className === 'string' ? page.className.split(/\s+/).filter(Boolean) : []
  for (const cls of classes) {
    if (!kept.includes(cls)) kept.push(cls)
  }
  return { ...page, className: kept.join(' ') }
}

export const PRO_PAGE_CHROME_MODES = ['blocks', 'flat'] as const

export const PRO_ADMIN_SHELL_CLASS = 'vamis-pro-admin'
export const PRO_PAGE_BLOCK_CLASS = 'vamis-pro-page'
export const PRO_PAGE_FLAT_CLASS = 'vamis-pro-page--flat'
export const PRO_CRUD_BLOCK_CLASS = 'vamis-pro-crud'
export const PRO_TOOLBAR_CLASS = 'vamis-pro-toolbar'

const OWNED_PAGE_CLASSES = new Set([PRO_PAGE_BLOCK_CLASS, PRO_PAGE_FLAT_CLASS])
const OWNED_CRUD_CLASSES = new Set([PRO_CRUD_BLOCK_CLASS])

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function stripClasses(className: unknown, owned: ReadonlySet<string>): string {
  if (typeof className !== 'string') return ''
  return className.split(/\s+/).filter((token) => token && !owned.has(token)).join(' ')
}

function withClasses(node: SchemaObject, owned: ReadonlySet<string>, add: readonly string[]): SchemaObject {
  const kept = stripClasses(node.className, owned)
  const tokens = kept ? kept.split(/\s+/).filter(Boolean) : []
  for (const cls of add) {
    if (!tokens.includes(cls)) tokens.push(cls)
  }
  const next: SchemaObject = { ...node }
  if (tokens.length) next.className = tokens.join(' ')
  else delete next.className
  return next
}

/** 校验并归一 `pageChrome`：缺省 `'blocks'`，仅接受 `'blocks' | 'flat' | false`。 */
export function normalizeProPageChrome(value: unknown, path = 'pageChrome'): ProPageChrome {
  if (value === undefined) return 'blocks'
  if (value === 'blocks' || value === 'flat' || value === false) return value
  throw new ProCompileError('INVALID_RESOURCE_SPEC', path, 'pageChrome must be "blocks", "flat", or false')
}

/** 给原生 `crud` 节点应用 Pro CRUD 块级外壳类（幂等，不修改入参，保留业务自定义类名）。 */
export function applyProCrudChrome(crud: SchemaObject, chrome: ProPageChrome = 'blocks'): SchemaObject {
  const resolved = normalizeProPageChrome(chrome)
  return withClasses(crud, OWNED_CRUD_CLASSES, resolved === 'blocks' ? [PRO_CRUD_BLOCK_CLASS] : [])
}

function tagLayoutCruds(node: unknown, chrome: ProPageChrome): unknown {
  if (Array.isArray(node)) return node.map((item) => tagLayoutCruds(item, chrome))
  if (!isRecord(node)) return node
  if (node.type === 'crud') return applyProCrudChrome(node as SchemaObject, chrome)
  if (node.type === 'form') return node
  const out: Record<string, unknown> = { ...node }
  for (const key of ['body', 'columns', 'tabs', 'steps'] as const) {
    if (key in out) out[key] = tagLayoutCruds(out[key], chrome)
  }
  return out
}

/**
 * 给原生 `type: 'page'` 节点应用 Pro 页面外壳模板类，并同步整理页面布局槽内 CRUD 的 `vamis-pro-crud` 类（幂等、纯函数、不改入参）。
 * 非 `type: 'page'` 节点原样浅拷贝返回。
 */
export function applyProPageChrome(page: SchemaObject, chrome: ProPageChrome = 'blocks'): SchemaObject {
  if (!page || typeof page !== 'object' || page.type !== 'page') return page
  const resolved = normalizeProPageChrome(chrome)
  const base = tagLayoutCruds(page, resolved) as SchemaObject
  if (resolved === 'blocks') return withClasses(base, OWNED_PAGE_CLASSES, [PRO_PAGE_BLOCK_CLASS])
  if (resolved === 'flat') return withClasses(base, OWNED_PAGE_CLASSES, [PRO_PAGE_FLAT_CLASS])
  return withClasses(base, OWNED_PAGE_CLASSES, [])
}

/** 给原生 `app` 壳 Schema 挂 Pro 壳画布类（`false` 时不挂）。 */
export function applyProAdminShellChrome(app: SchemaObject, chrome: ProPageChrome = 'blocks'): SchemaObject {
  const resolved = normalizeProPageChrome(chrome)
  return withClasses(app, new Set([PRO_ADMIN_SHELL_CLASS]), resolved !== false ? [PRO_ADMIN_SHELL_CLASS] : [])
}

/**
 * 批量处理 `pro-admin` 路由页的外壳：跳过 `bare` 路由与登录页，普通 `type: 'page'` 直接套 `applyProPageChrome`，
 * `pro-page` / `pro-resource` 节点在自身未声明 `pageChrome` 时继承壳级 `pageChrome`。纯函数不改入参。
 */
export function applyProAdminPagesChrome(pages: unknown, chrome: ProPageChrome = 'blocks'): unknown {
  const resolved = normalizeProPageChrome(chrome)
  if (!Array.isArray(pages)) return pages
  return pages.map((item) => {
    if (!isRecord(item)) return item
    if (Array.isArray(item.children)) {
      return { ...item, children: applyProAdminPagesChrome(item.children, resolved) }
    }
    const schema = item.schema
    if (item.bare === true || !isRecord(schema)) return item
    const type = schema.type
    if (type === 'pro-login' || type === 'login') return item
    if (type === 'page') {
      return { ...item, schema: applyProPageChrome(schema as SchemaObject, resolved) }
    }
    if ((type === 'pro-page' || type === 'pro-resource') && schema.pageChrome === undefined) {
      return { ...item, schema: { ...schema, pageChrome: resolved } }
    }
    return item
  })
}

/** 把任意普通内容包成一张原生 `panel` 卡片积木（省略 title 即无标题白卡），便于模板与用户把自定义区块纳入统一分块体系。 */
export function createProBlockCard(
  body: SchemaObject['body'] | readonly unknown[],
  title?: ProDisplayText,
): SchemaObject {
  return {
    type: 'panel',
    ...(title !== undefined ? { title } : {}),
    body: body as SchemaObject['body'],
  }
}
