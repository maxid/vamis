import type { SchemaCollection, SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, dedicatedPanelTypes, legacyFieldsForPanel } from './panel-metadata'

export interface PanelTabDescriptor {
  id: string
  title: string
  tab: SchemaObject
}

export function panelTabDescriptorsForBody(body: SchemaCollection | undefined): PanelTabDescriptor[] {
  const nodes = body == null ? [] : Array.isArray(body) ? body : [body]
  for (const node of nodes) {
    if (node && typeof node === 'object' && node.type === 'tabs' && Array.isArray(node.tabs) && node.tabs.length) {
      const descriptors = (node.tabs as SchemaObject[])
        .filter((tab) => tab && typeof tab === 'object')
        .map((tab) => ({
          id: typeof tab.__editorId === 'string' && tab.__editorId ? tab.__editorId : String(tab.title || ''),
          title: String(tab.title || ''),
          tab,
        }))
        .filter((item) => item.id && item.title)
      if (descriptors.length) return descriptors
    }
  }
  const hasEventEditor = nodes.some((node) => node && typeof node === 'object' && node.type === 'event-editor')
  const titles = hasEventEditor ? ['属性', '外观', '事件'] : ['属性', '外观']
  const ids = ['properties', 'appearance', 'events']
  return titles.map((title, index) => ({ id: ids[index], title, tab: { title } }))
}

export function panelTabTitlesForBody(body: SchemaCollection | undefined): string[] {
  const nodes = body == null ? [] : Array.isArray(body) ? body : [body]
  for (const node of nodes) {
    if (node && typeof node === 'object' && node.type === 'tabs' && Array.isArray(node.tabs) && node.tabs.length) {
      const titles = node.tabs
        .map((tab) => (tab && typeof tab === 'object' ? String(tab.title || '') : ''))
        .filter(Boolean)
      if (titles.length) return titles
    }
  }
  const hasEventEditor = nodes.some((node) => node && typeof node === 'object' && node.type === 'event-editor')
  return hasEventEditor ? ['属性', '外观', '事件'] : ['属性', '外观']
}

export type PropControl = 'text' | 'textarea' | 'number' | 'boolean' | 'select'
export type EventActionType = 'toast' | 'ajax' | 'dialog' | 'drawer' | 'setValue' | 'reload'

export interface PropField {
  key: string
  label: string
  control: PropControl
  options?: { label: string; value: string }[]
}

export { formPanelBody, crudPanelBody } from './panel-metadata'

const PAGE_PROP_FIELDS: PropField[] = [
  { key: 'title', label: '页面标题', control: 'text' },
  { key: 'subTitle', label: '副标题', control: 'text' },
  { key: 'initApi', label: '初始化接口', control: 'text' },
  { key: 'asideResizor', label: '边栏宽度可调节', control: 'boolean' },
]

const EXTRA_PROP_FIELDS: Record<string, PropField[]> = {
  page: PAGE_PROP_FIELDS,
  cards: [
    { key: 'source', label: '数据源', control: 'text' },
    { key: 'title', label: '标题', control: 'text' },
  ],
  list: [
    { key: 'source', label: '数据源', control: 'text' },
    { key: 'placeholder', label: '空数据提示', control: 'text' },
  ],
}

function buildTypeProps(): Record<string, PropField[]> {
  const result: Record<string, PropField[]> = {}
  for (const type of dedicatedPanelTypes()) {
    result[type] = legacyFieldsForPanel(type) || []
  }
  Object.assign(result, EXTRA_PROP_FIELDS)
  return result
}

export const typeProps: Record<string, PropField[]> = buildTypeProps()

const COLUMN_FIELDS: PropField[] = [
  { key: 'name', label: '列字段名', control: 'text' },
  { key: 'label', label: '列标题', control: 'text' },
  { key: 'type', label: '列类型', control: 'text' },
  { key: 'sortable', label: '可排序', control: 'boolean' },
  { key: 'searchable', label: '可搜索', control: 'boolean' },
]

const ALIAS_PANEL: Record<string, string> = {
  'static-table': 'table',
  'multi-select': 'select',
}

function isColumnLike(type: string | undefined, schema?: Record<string, unknown> | null): boolean {
  if (!schema) return false
  if (type === 'operation') return true
  return !type && typeof schema.name === 'string' && (schema.label != null || schema.sortable != null)
}

export function fieldsForType(type?: string, schema?: Record<string, unknown> | null): PropField[] {
  if (type) {
    const mapped = ALIAS_PANEL[type] || type
    if (Object.prototype.hasOwnProperty.call(typeProps, mapped)) return typeProps[mapped]
  }
  if (isColumnLike(type, schema)) return COLUMN_FIELDS
  return []
}

export function panelBodyForType(
  type?: string,
  options?: { composeContractProperties?: boolean },
): SchemaObject[] | undefined {
  if (!type) return undefined
  return buildPanelBody(type, options)
}
