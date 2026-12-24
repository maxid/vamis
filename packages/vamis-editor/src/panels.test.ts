import { describe, expect, it } from 'vitest'
import { crudPanelBody, fieldsForType, formPanelBody, panelBodyForType } from './panels'
import type { SchemaObject } from '@maxid-open/vamis-core'

function walk(nodes: SchemaObject[], visit: (node: SchemaObject) => void) {
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue
    visit(node)
    for (const key of ['body', 'controls', 'tabs', 'items', 'columns'] as const) {
      const value = node[key]
      if (Array.isArray(value)) walk(value as SchemaObject[], visit)
    }
  }
}

const SUPPORTED_CONTROLS = new Set([
  'tabs',
  'collapse',
  'input-text',
  'textarea',
  'input-number',
  'switch',
  'select',
  'json',
  'event-editor',
])

describe('dedicated editor panels', () => {
  it('builds a grouped Form panel with the runtime fields', () => {
    const body = formPanelBody()
    const tabs = body[0].tabs as SchemaObject[]
    expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
    const names = new Set<string>()
    walk(body, (node) => {
      if (typeof node.name === 'string') names.add(node.name)
    })
    for (const name of ['title', 'submitText', 'submitOnChange', 'initApi', 'api', 'mode', 'labelAlign', 'labelWidth', 'wrapWithPanel', 'rules', 'onEvent']) {
      expect(names.has(name), name).toBe(true)
    }
    expect(panelBodyForType('form')).toEqual(body)
  })

  it('builds a grouped CRUD panel with regular, API, appearance, event and other tabs', () => {
    const body = crudPanelBody()
    const tabs = body[0].tabs as SchemaObject[]
    expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
    const property = tabs[0].body as SchemaObject[]
    expect(property.map((node) => node.title)).toEqual(['常规', '操作列', '接口', '其他'])
    const nodes = new Map<string, SchemaObject>()
    walk(body, (node) => {
      if (typeof node.name === 'string') nodes.set(node.name, node)
    })
    for (const name of ['filter', 'selectable', 'multiple', 'syncLocation', 'primaryField', 'api', 'perPage', 'mode', 'onEvent', 'bulkActions', 'headerToolbar']) {
      expect(nodes.has(name), name).toBe(true)
    }
    expect(nodes.get('bulkActions')?.type).toBe('json')
    expect(nodes.get('headerToolbar')?.type).toBe('json')
    const viaFactory = panelBodyForType('crud')
    expect((viaFactory?.[0].tabs as SchemaObject[]).map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
  })

  it('keeps the legacy flat field map for other types and aliases', () => {
    expect(panelBodyForType('input-text')).toBeUndefined()
    expect(fieldsForType('form').length).toBeGreaterThan(0)
    expect(fieldsForType('multi-select').length).toBe(fieldsForType('select').length)
  })

  it('uses only controls implemented by SchemaControls', () => {
    for (const body of [formPanelBody(), crudPanelBody()]) {
      walk(body, (node) => {
        if (typeof node.type === 'string') {
          expect(SUPPORTED_CONTROLS.has(node.type), `${node.type} in ${JSON.stringify(node.name || node.title)}`).toBe(true)
        }
      })
    }
  })

  it('exposes a default filter builder that restores a filter when enabled', () => {
    const body = crudPanelBody()
    let filterNode: SchemaObject | undefined
    walk(body, (node) => {
      if (node.name === 'filter') filterNode = node
    })
    expect(filterNode?.pipeIn?.({}, {})).toBe(true)
    expect(filterNode?.pipeIn?.(undefined, {})).toBe(false)
    expect(filterNode?.pipeOut?.(true, {})).toEqual({
      title: '查询条件',
      body: [{ type: 'input-text', name: 'keywords', label: '关键字' }],
    })
    expect(filterNode?.pipeOut?.(false, {})).toBeUndefined()
  })
})
