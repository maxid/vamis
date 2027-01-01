import type { SchemaNode, SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import {
  appendProPageModifierClasses,
  applyProPageChrome,
  normalizeProPageChrome,
  proPageModifierClasses,
  validateProPageModifiers,
  type ProPageCardGutter,
  type ProPageCardVariant,
  type ProPageChrome,
} from './page-chrome'
import { compileResourceConfig, type ResourcePageConfig } from '../patterns/resource-management'
import {
  createExceptionPageTemplate,
  createProfilePageTemplate,
  createResultTemplate,
  type ExceptionPageOptions,
  type ProfilePageOptions,
  type ResultPageOptions,
} from '../presets/profile-status'
import { isDisplayText, optionalDisplay, putDisplay, type ProDisplayText } from '../locale'
import { clonePlainJson, fail, isPlainObject, requireObject } from '../presets/shared'

type Slot = SchemaNode | readonly SchemaNode[]
type Section = { title?: string; body: Slot; [key: string]: unknown }

type FormSlots =
  | { groups: readonly Section[]; body?: never }
  | { body: Slot; groups?: never }

interface PageFrame {
  title?: ProDisplayText
  description?: ProDisplayText
  data?: Readonly<Record<string, unknown>>
  toolbar?: Slot
  /** 页面外壳模板：`'blocks'`（默认，灰画布透明页头 + 独立白卡积木块）| `'flat'`（整页白纸）| `false`（纯原生不加 Pro 外壳类）。 */
  pageChrome?: ProPageChrome
  /** 页头吸顶（CSS sticky，默认 false）。 */
  fixedHeader?: boolean
  /** 页面底部工具条（元素右排，渲染为 `vamis-pro-page-footer` 容器原语）。 */
  footer?: Slot
  /** 分块卡片边框外观，默认 `'outlined'`。 */
  cardVariant?: ProPageCardVariant
  /** 分块间距档位 `'md'`（16px，默认）| `'lg'`（20px）| `'xl'`（24px）。 */
  cardGutter?: ProPageCardGutter
  /** 分块卡片标题下分割线，默认 false。 */
  cardHeaderBordered?: boolean
  /** 分块卡片悬浮阴影浮起，默认 false。 */
  cardHoverable?: boolean
}

interface DetailSlots {
  items: readonly { label: ProDisplayText; content: Slot; span?: number }[]
  related?: Slot
  back?: SchemaObject
}

type PlainPageConfig = { mode?: never } & (
  | (PageFrame & { layout?: 'page'; tabs: readonly Section[]; body?: never })
  | (PageFrame & { layout?: 'page'; body?: Slot; tabs?: never })
  | (PageFrame & { layout: 'list'; query?: SchemaObject; body: Slot; pagination?: Slot })
  | (PageFrame & { layout: 'form'; actions?: readonly SchemaObject[] } & FormSlots)
  | (PageFrame & { layout: 'detail' } & DetailSlots)
  | (PageFrame & { layout: 'dashboard'; metrics: readonly SchemaObject[]; charts?: Slot })
  | (PageFrame & { layout: 'split'; left: Slot; right: Slot })
  | (PageFrame & { layout: 'tree-table'; tree: Slot; table: Slot })
  | (PageFrame & { layout: 'wizard'; steps: readonly Section[] })
  | (PageFrame & { layout: 'settings'; aside: Slot; body: Slot })
  | ({ layout: 'profile'; pageChrome?: ProPageChrome } & ProfilePageOptions)
  | ({ layout: 'result'; pageChrome?: ProPageChrome } & ResultPageOptions)
  | ({ layout: 'exception'; pageChrome?: ProPageChrome } & ExceptionPageOptions)
)

const FRAME_KEYS = ['layout', 'title', 'description', 'data', 'toolbar', 'pageChrome', 'fixedHeader', 'footer', 'cardVariant', 'cardGutter', 'cardHeaderBordered', 'cardHoverable'] as const
const LAYOUT_KEYS: Record<string, readonly string[]> = {
  page: [...FRAME_KEYS, 'body', 'tabs'],
  list: [...FRAME_KEYS, 'query', 'body', 'pagination'],
  form: [...FRAME_KEYS, 'groups', 'body', 'actions'],
  detail: [...FRAME_KEYS, 'items', 'related', 'back'],
  dashboard: [...FRAME_KEYS, 'metrics', 'charts'],
  split: [...FRAME_KEYS, 'left', 'right'],
  'tree-table': [...FRAME_KEYS, 'tree', 'table'],
  wizard: [...FRAME_KEYS, 'steps'],
  settings: [...FRAME_KEYS, 'aside', 'body'],
  profile: ['layout', 'profile', 'password', 'className', 'pageChrome'],
  result: ['layout', 'kind', 'title', 'description', 'actions', 'pageChrome'],
  exception: ['layout', 'kind', 'title', 'description', 'homeUrl', 'homeLabel', 'backLabel', 'showBack', 'pageChrome'],
}

export type PageLayoutConfig = { type?: never } & (PlainPageConfig | ResourcePageConfig)

function nodes(slot?: Slot): SchemaNode[] {
  return slot === undefined ? [] : Array.isArray(slot) ? [...slot] : [slot]
}

function sections(items: readonly Section[], path: string) {
  if (!Array.isArray(items) || !items.length) fail(path)
  items.forEach((section, index) => {
    if (!isPlainObject(section) || section.body == null) fail(`${path}[${index}].body`)
  })
  return items
}

function rejectUnknown(config: object, layout: string) {
  const allowed = LAYOUT_KEYS[layout]
  for (const key of Object.keys(config)) {
    if (!allowed.includes(key)) throw new ProCompileError('UNSUPPORTED_PATTERN', key)
  }
}

function requireSlot(slot: unknown, path: string): asserts slot is Slot {
  if (slot == null || slot === '') fail(path)
}

function pair(left: Slot, right: Slot, leftSpan: number, rightSpan: number): SchemaObject {
  return {
    type: 'grid',
    columns: [
      { md: leftSpan, xs: 12, body: left },
      { md: rightSpan, xs: 12, body: right },
    ],
  }
}

function frame(config: PageFrame, body: Slot, toolbar = config.toolbar): SchemaObject {
  const resolvedBody: Slot = config.footer !== undefined
    ? [...nodes(body), { type: 'container', className: 'vamis-pro-page-footer', body: nodes(config.footer) }]
    : body
  const page: SchemaObject = {
    type: 'page',
    ...(config.data !== undefined && { data: requireObject(config.data, 'data') }),
    ...(toolbar !== undefined && { toolbar }),
    body: resolvedBody,
  }
  if (config.title !== undefined) putDisplay(page, 'title', optionalDisplay(config.title, 'title'))
  if (config.description !== undefined) putDisplay(page, 'subTitle', optionalDisplay(config.description, 'description'))
  const chromePage = applyProPageChrome(clonePlainJson(page, 'schema'), config.pageChrome)
  if (normalizeProPageChrome(config.pageChrome) === false) return chromePage
  return appendProPageModifierClasses(chromePage, proPageModifierClasses(config))
}

/** 仅编译无 type 的页面配置，普通 Schema 和登录页由应用入口分流。 */
export function compilePageLayout(config: PageLayoutConfig): SchemaObject {
  requireObject(config, 'schema')
  if (config.mode === 'resource') return compileResourceConfig(config)
  if (config.mode !== undefined) throw new ProCompileError('UNSUPPORTED_PATTERN', 'mode')
  const layout = config.layout === undefined ? 'page' : config.layout
  if (typeof layout !== 'string' || !Object.hasOwn(LAYOUT_KEYS, layout)) {
    throw new ProCompileError('UNSUPPORTED_PATTERN', 'layout')
  }
  if (layout === 'dashboard' && (!Array.isArray((config as { metrics?: unknown }).metrics) || !(config as { metrics: unknown[] }).metrics.length)) fail('metrics')
  if (layout === 'split') {
    requireSlot((config as { left?: unknown }).left, 'left')
    requireSlot((config as { right?: unknown }).right, 'right')
  }
  if (layout === 'tree-table') {
    requireSlot((config as { tree?: unknown }).tree, 'tree')
    requireSlot((config as { table?: unknown }).table, 'table')
  }
  if (layout === 'settings') {
    requireSlot((config as { aside?: unknown }).aside, 'aside')
    requireSlot((config as { body?: unknown }).body, 'body')
  }
  rejectUnknown(config, layout)
  validateProPageModifiers(config as unknown as Record<string, unknown>, 'schema')
  switch (config.layout) {
    case undefined:
    case 'page': {
      const pageConf = config as PageFrame & { tabs?: readonly Section[]; body?: Slot }
      if (pageConf.tabs !== undefined) {
        if (pageConf.body !== undefined && pageConf.body !== null && pageConf.body !== '') fail('tabs')
        return frame(pageConf, { type: 'tabs', tabs: sections(pageConf.tabs, 'tabs') })
      }
      return frame(config, pageConf.body ?? [])
    }
    case 'list': {
      const { body, query, toolbar, pagination, ...header } = config
      if (body == null) fail('body')
      if (isPlainObject(body) && body.type === 'crud') {
        return frame(header, {
          ...body,
          ...(query !== undefined && { filter: query }),
          ...(toolbar !== undefined && { headerToolbar: nodes(toolbar) }),
          ...(pagination !== undefined && { footerToolbar: nodes(pagination) }),
        })
      }
      return frame(config, [...nodes(query), ...nodes(body), ...nodes(pagination)])
    }
    case 'form': {
      if (config.groups !== undefined && config.body !== undefined) fail('groups')
      const body = config.groups === undefined
        ? config.body
        : sections(config.groups, 'groups').map((group) => ({ ...group, type: 'fieldset' }))
      if (body == null) fail('body')
      const form: SchemaObject = isPlainObject(body) && body.type === 'form' ? body : { type: 'form', body }
      return frame(config, {
        title: false, ...form,
        actions: config.actions ?? form.actions ?? [
          putDisplay({ type: 'button', actionType: 'goBack' }, 'label', undefined, 'form.cancel'),
          putDisplay({ type: 'submit', level: 'primary' }, 'label', undefined, 'form.submit'),
        ],
      })
    }
    case 'wizard':
      return frame(config, { type: 'wizard', steps: sections(config.steps, 'steps') })
    case 'dashboard': {
      if (!Array.isArray(config.metrics) || !config.metrics.length) fail('metrics')
      const columns = config.metrics.map((metric, index) => {
        if (!isPlainObject(metric)) fail(`metrics[${index}]`)
        const card = typeof metric.type === 'string' ? metric : { type: 'panel', ...metric }
        if (card.body == null) fail(`metrics[${index}].body`)
        return { md: 6, xs: 12, body: card }
      })
      const body: SchemaNode[] = [{ type: 'grid', gap: 'md', columns }]
      if (config.charts !== undefined) body.push(...nodes(config.charts))
      return frame(config, { type: 'container', body })
    }
    case 'split':
      requireSlot(config.left, 'left')
      requireSlot(config.right, 'right')
      return frame(config, pair(config.left, config.right, 4, 8))
    case 'tree-table':
      requireSlot(config.tree, 'tree')
      requireSlot(config.table, 'table')
      return frame(config, pair(config.tree, config.table, 3, 9))
    case 'settings':
      requireSlot(config.aside, 'aside')
      requireSlot(config.body, 'body')
      return frame(config, pair(config.aside, config.body, 3, 9))
    case 'detail': {
      const { items, related, back = putDisplay({ type: 'button', actionType: 'goBack' }, 'label', undefined, 'detail.back') } = config
      if (!Array.isArray(items) || !items.length) fail('items')
      const compiledItems = items.map((item, index) => {
        if (!isPlainObject(item) || !isDisplayText(item.label) || item.content == null) fail(`items[${index}]`)
        const next = { ...item }
        putDisplay(next as SchemaObject, 'label', item.label)
        return next
      })
      return frame(
        { ...config, toolbar: config.toolbar ?? [back] },
        [{ type: 'property', items: compiledItems }, ...nodes(related)],
      )
    }
    case 'profile': {
      const { layout: _layout, pageChrome, ...options } = config
      return applyProPageChrome(createProfilePageTemplate(options), pageChrome)
    }
    case 'result': {
      const { layout: _layout, pageChrome, ...options } = config
      return applyProPageChrome(createResultTemplate(options), pageChrome)
    }
    case 'exception': {
      const { layout: _layout, pageChrome, ...options } = config
      return applyProPageChrome(createExceptionPageTemplate(options), pageChrome)
    }
    default:
      throw new ProCompileError('UNSUPPORTED_PATTERN', 'layout')
  }
}
