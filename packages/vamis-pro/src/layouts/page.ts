import type { SchemaNode, SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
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
}

interface DetailSlots {
  items: readonly { label: ProDisplayText; content: Slot; span?: number }[]
  related?: Slot
  back?: SchemaObject
}

type PlainPageConfig = { mode?: never } & (
  | (PageFrame & { layout?: 'page'; body?: Slot })
  | (PageFrame & { layout: 'list'; query?: SchemaObject; body: Slot; pagination?: Slot })
  | (PageFrame & { layout: 'form'; actions?: readonly SchemaObject[] } & FormSlots)
  | (PageFrame & { layout: 'detail' } & DetailSlots)
  | (PageFrame & { layout: 'dashboard'; metrics: readonly SchemaObject[]; charts?: Slot })
  | (PageFrame & { layout: 'split'; left: Slot; right: Slot })
  | (PageFrame & { layout: 'tree-table'; tree: Slot; table: Slot })
  | (PageFrame & { layout: 'wizard'; steps: readonly Section[] })
  | (PageFrame & { layout: 'settings'; aside: Slot; body: Slot })
  | ({ layout: 'profile' } & ProfilePageOptions)
  | ({ layout: 'result' } & ResultPageOptions)
  | ({ layout: 'exception' } & ExceptionPageOptions)
)

const FRAME_KEYS = ['layout', 'title', 'description', 'data', 'toolbar'] as const
const LAYOUT_KEYS: Record<string, readonly string[]> = {
  page: [...FRAME_KEYS, 'body'],
  list: [...FRAME_KEYS, 'query', 'body', 'pagination'],
  form: [...FRAME_KEYS, 'groups', 'body', 'actions'],
  detail: [...FRAME_KEYS, 'items', 'related', 'back'],
  dashboard: [...FRAME_KEYS, 'metrics', 'charts'],
  split: [...FRAME_KEYS, 'left', 'right'],
  'tree-table': [...FRAME_KEYS, 'tree', 'table'],
  wizard: [...FRAME_KEYS, 'steps'],
  settings: [...FRAME_KEYS, 'aside', 'body'],
  profile: ['layout', 'profile', 'password', 'className'],
  result: ['layout', 'kind', 'title', 'description', 'actions'],
  exception: ['layout', 'kind', 'title', 'description', 'homeUrl', 'homeLabel', 'backLabel', 'showBack'],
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
  const page: SchemaObject = {
    type: 'page',
    ...(config.data !== undefined && { data: requireObject(config.data, 'data') }),
    ...(toolbar !== undefined && { toolbar }),
    body,
  }
  if (config.title !== undefined) putDisplay(page, 'title', optionalDisplay(config.title, 'title'))
  if (config.description !== undefined) putDisplay(page, 'subTitle', optionalDisplay(config.description, 'description'))
  return clonePlainJson(page, 'schema')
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
  switch (config.layout) {
    case undefined:
    case 'page':
      return frame(config, config.body ?? [])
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
      const body: SchemaNode[] = [{ type: 'grid', columns }]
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
      const { layout: _layout, ...options } = config
      return createProfilePageTemplate(options)
    }
    case 'result': {
      const { layout: _layout, ...options } = config
      return createResultTemplate(options)
    }
    case 'exception': {
      const { layout: _layout, ...options } = config
      return createExceptionPageTemplate(options)
    }
    default:
      throw new ProCompileError('UNSUPPORTED_PATTERN', 'layout')
  }
}
