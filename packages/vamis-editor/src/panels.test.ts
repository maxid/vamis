import { describe, expect, it } from 'vitest'
import { getByPath, setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'
import { crudPanelBody, fieldsForType, formPanelBody, panelBodyForType, typeProps } from './panels'
import { hasDedicatedPanel } from './panel-metadata'
import { paletteGroups } from './palette'

function walk(nodes: unknown, visit: (node: SchemaObject) => void) {
  if (!Array.isArray(nodes)) return
  for (const node of nodes as SchemaObject[]) {
    if (!node || typeof node !== 'object') continue
    visit(node)
    for (const key of ['body', 'controls', 'tabs', 'items', 'columns'] as const) {
      const value = node[key]
      if (Array.isArray(value)) walk(value, visit)
    }
  }
}

function fieldMap(body: SchemaObject[]): Map<string, SchemaObject> {
  const map = new Map<string, SchemaObject>()
  walk(body, (node) => {
    if (typeof node.name === 'string' && node.name && node.type !== 'tabs' && node.type !== 'collapse') {
      map.set(node.name, node)
    }
  })
  return map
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
  'list-items-editor',
  'checkboxes',
  'button-group-select',
  'api-config-control',
  'remark-switch-control',
  'theme-color-control',
  'theme-border-control',
  'theme-radius-control',
  'theme-padding-control',
  'theme-shadow-control',
  'theme-font-control',
  'theme-base-fields',
  'css-code-editor',
  'tpl',
  'contract-property-readonly',
])

const STRUCTURED_APPEARANCE_TYPES = new Set([
  'container',
  'panel',
  'form',
  'input-text',
  'input-email',
  'input-password',
  'input-url',
  'button',
  'action',
])

const paletteTypes = [...new Set(paletteGroups.flatMap((group) => group.items.map((item) => item.type)))]
const dedicatedPaletteTypes = paletteTypes.filter((type) => hasDedicatedPanel(type))

describe('palette panel coverage', () => {
  it('covers every current palette type with 属性 / 外观 / 事件 groups', () => {
    expect(paletteTypes.length).toBeGreaterThan(40)
    expect(dedicatedPaletteTypes.length).toBeGreaterThan(40)
    for (const type of dedicatedPaletteTypes) {
      const body = panelBodyForType(type)
      expect(body, type).toBeDefined()
      expect(body?.[0].type).toBe('tabs')
      const tabs = body?.[0].tabs as SchemaObject[]
      expect(tabs.map((tab) => tab.title)).toEqual(
        type === 'crud' ? ['常规', '接口', '外观', '事件', '其他'] : ['属性', '外观', '事件'],
      )

      for (const tab of tabs) {
        expect(Array.isArray(tab.body)).toBe(true)
        expect((tab.body as SchemaObject[]).length, `${type}:${String(tab.title)}`).toBeGreaterThan(0)
        for (const group of tab.body as SchemaObject[]) {
          expect(group.type, `${type} group`).toBe('collapse')
          expect(group.collapsed === false || group.title === 'CSS 类名').toBe(true)
          expect(Array.isArray(group.body) && (group.body as SchemaObject[]).length > 0).toBe(true)
        }
      }

      const map = fieldMap(body || [])
      expect(map.size, `${type} fields`).toBeGreaterThan(2)
      expect(map.has('onEvent'), `${type} onEvent`).toBe(true)
      for (const [name, node] of map) {
        if (node.type === 'event-editor') continue
        expect(typeof node.label === 'string' && /[一-龥]/.test(node.label), `${type}.${name} 中文标签`).toBe(true)
      }
    }
  })

  it('uses only SchemaControls / Vamis supported controls and never edits component type', () => {
    for (const type of paletteTypes) {
      const body = panelBodyForType(type) || []
      walk(body, (node) => {
        if (typeof node.type === 'string') {
          expect(SUPPORTED_CONTROLS.has(node.type), `${type}: ${node.type}`).toBe(true)
        }
        expect(node.name).not.toBe('type')
        expect(node.name).not.toBe('feat')
        expect(node.name).not.toBe('dsType')
      })
    }
  })

  it('exposes core main-path fields with Chinese options on key controls', () => {
    expect(fieldMap(panelBodyForType('input-text') || [])).toBeDefined()
    const textFields = fieldMap(panelBodyForType('input-text') || [])
    for (const name of ['name', 'label', 'placeholder', 'clearable', 'maxLength', 'required']) {
      expect(textFields.has(name), `input-text.${name}`).toBe(true)
    }

    const selectFields = fieldMap(panelBodyForType('select') || [])
    for (const name of ['options', 'source', 'multiple', 'searchable', 'clearable', 'joinValues']) {
      expect(selectFields.has(name), `select.${name}`).toBe(true)
    }
    expect(selectFields.get('options')?.type).toBe('list-items-editor')

    const formFields = fieldMap(formPanelBody())
    const mode = formFields.get('mode')
    expect(mode?.options?.map((opt: { label: string }) => opt.label)).toEqual(['上下布局', '水平布局', '行内布局', '行内行列'])
    expect(formFields.get('labelAlign')?.options?.map((opt: { label: string }) => opt.label)).toEqual(['水平居左', '水平居右'])
  })

  it('returns undefined for unknown types and keeps fieldsForType / typeProps compatible', () => {
    expect(panelBodyForType()).toBeUndefined()
    expect(panelBodyForType('definitely-unknown-type')).toBeUndefined()
    expect(fieldsForType('definitely-unknown-type')).toEqual([])
    expect(panelBodyForType('input-text')).toBeDefined()

    expect(Array.isArray(typeProps['input-text'])).toBe(true)
    expect(fieldsForType('form').length).toBeGreaterThan(5)
    expect(fieldsForType('form').every((field) => /[一-龥]/.test(field.label))).toBe(true)
    expect(fieldsForType('multi-select').length).toBe(fieldsForType('select').length)
    expect(fieldsForType('static-table').length).toBe(fieldsForType('table').length)

    const columnFields = fieldsForType(undefined, { name: 'id', label: 'ID' })
    expect(columnFields.some((field) => field.key === 'sortable')).toBe(true)
  })
})

describe('Form and CRUD dedicated panels', () => {
  it('builds Form panel with runtime fields and grouped appearance', () => {
    const body = formPanelBody()
    const tabs = body[0].tabs as SchemaObject[]
    expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
    const property = tabs[0].body as SchemaObject[]
    expect(property.map((node) => node.title)).toEqual(['数据源', '基本', '提交设置', '组合校验', '高级', '其他属性', '状态'])
    const names = fieldMap(body)
    for (const name of ['title', 'submitText', 'submitOnChange', 'initApi', 'api', 'mode', 'labelAlign', 'labelWidth', 'wrapWithPanel', 'rules', 'onEvent']) {
      expect(names.has(name), name).toBe(true)
    }
    expect(JSON.stringify(panelBodyForType('form'))).toBe(JSON.stringify(body))
  })

  it('builds CRUD panel with top-level regular, API, appearance, event and other tabs', () => {
    const body = crudPanelBody()
    const tabs = body[0].tabs as SchemaObject[]
    expect(tabs.map((tab) => tab.title)).toEqual(['常规', '接口', '外观', '事件', '其他'])
    expect((tabs[0].body as SchemaObject[]).map((node) => node.title)).toEqual(['常用设置', '批量操作'])
    expect((tabs[1].body as SchemaObject[]).map((node) => node.title)).toEqual(['接口配置', '拉取与分页'])
    expect((tabs[2].body as SchemaObject[]).map((node) => node.title)).toEqual(['列表', '工具栏', '基本样式'])
    expect((tabs[3].body as SchemaObject[]).map((node) => node.title)).toEqual(['事件动作'])
    expect((tabs[4].body as SchemaObject[]).map((node) => node.title)).toEqual(['状态', '数据映射'])
    const nodes = fieldMap(body)
    for (const name of ['filter', 'selectable', 'multiple', 'syncLocation', 'primaryField', 'api', 'perPage', 'mode', 'onEvent', 'bulkActions', 'headerToolbar']) {
      expect(nodes.has(name), name).toBe(true)
    }
    expect(nodes.get('bulkActions')?.type).toBe('json')
    expect(nodes.get('headerToolbar')?.type).toBe('json')
    expect(panelBodyForType('crud')).toEqual(body)
  })

  it('keeps CRUD filter pipeIn/pipeOut round-trip and off-clears contract', () => {
    const filter = fieldMap(crudPanelBody()).get('filter')
    expect(filter?.pipeIn?.({}, {})).toBe(true)
    expect(filter?.pipeIn?.(undefined, {})).toBe(false)
    const enabled = filter?.pipeOut?.(true, {})
    expect(enabled).toEqual({
      title: '查询条件',
      body: [{ type: 'input-text', name: 'keywords', label: '关键字' }],
    })
    expect(filter?.pipeOut?.(false, {})).toBeUndefined()
    expect(filter?.pipeIn?.(filter?.pipeOut?.(false, {}), {})).toBe(false)
  })
})

describe('panel value defaults and pipes', () => {
  function displayValue(node: SchemaObject, schema: Record<string, unknown>): unknown {
    let value = getByPath(schema, String(node.name))
    if (typeof node.pipeIn === 'function') value = node.pipeIn(value, schema)
    if (value === undefined && node.value !== undefined) value = node.value
    return value
  }

  it('never lets switch defaults overwrite an explicit false value', () => {
    let defaultOnChecked = 0
    for (const type of [...paletteTypes, 'collapse', 'table']) {
      const body = panelBodyForType(type) || []
      walk(body, (node) => {
        if (node.type !== 'switch' || typeof node.name !== 'string') return
        const withFalse = setByPathCopy({}, node.name!, false)
        expect(displayValue(node, withFalse), `${type}.${node.name} false`).toBe(false)
        const emptyDisplay = displayValue(node, {})
        if (emptyDisplay === true) {
          defaultOnChecked += 1
          expect(typeof node.pipeIn === 'function' || node.value === true).toBe(true)
        }
        if (typeof node.pipeOut === 'function') {
          if (node.name === 'persistData') {
            const key = node.pipeOut(true, undefined, { name: 'login' })
            expect(key).toBe('vamis-editor-form-login')
            expect(node.pipeOut(true, key, { name: 'login' })).toBe(key)
            expect(displayValue(node, setByPathCopy({}, node.name!, key))).toBe(true)
            expect(node.pipeOut(false, key, { name: 'login' })).toBeUndefined()
            expect(displayValue(node, {})).toBe(false)
            return
          }
          const written = node.pipeOut(true, undefined, {})
          expect(displayValue(node, setByPathCopy({}, node.name!, written))).toBe(true)
          const cleared = node.pipeOut(false, written, {})
          if (cleared === undefined) {
            expect(displayValue(node, {})).toBe(false)
          }
        }
      })
    }
    expect(defaultOnChecked).toBeGreaterThan(5)
  })

  it('converts numeric tab keys and perPageAvailable arrays without losing empty semantics', () => {
    const crudFields = fieldMap(crudPanelBody())
    const perPageAvailable = crudFields.get('perPageAvailable')!
    expect(perPageAvailable.pipeIn?.([10, 20, 50], {})).toBe('10,20,50')
    expect(perPageAvailable.pipeOut?.('10, 20, 50', {})).toEqual([10, 20, 50])
    expect(perPageAvailable.pipeOut?.('', {})).toBeUndefined()
    expect(perPageAvailable.pipeOut?.('abc', {})).toBeUndefined()

    const tabFields = fieldMap(panelBodyForType('tabs') || [])
    expect(tabFields.get('defaultKey')?.pipeOut?.('2', {})).toBe(2)
    expect(tabFields.get('defaultKey')?.pipeOut?.('tab-a', {})).toBe('tab-a')
    expect(tabFields.get('activeKey')?.pipeOut?.('', {})).toBe('')
  })

  it('supports nested style fields on every appearance tab', () => {
    for (const type of dedicatedPaletteTypes) {
      const body = panelBodyForType(type)!
      const appearance = (body[0].tabs as SchemaObject[]).find((tab) => tab.title === '外观')!
      const fields = fieldMap(appearance.body as SchemaObject[])
      if (STRUCTURED_APPEARANCE_TYPES.has(type)) {
        const amisHasClassGroup = !['input-text', 'input-email', 'input-password', 'input-url', 'button', 'action'].includes(type)
        expect(fields.has('className'), `${type} 外观类名组与 Amis 一致`).toBe(amisHasClassGroup)
        const typesInAppearance: string[] = []
        walk(appearance.body, (node) => {
          if (node.type) typesInAppearance.push(String(node.type))
        })
        expect(
          typesInAppearance.some((t) => t === 'theme-base-fields' || t === 'theme-color-control'),
          `${type} 外观使用主题控件`,
        ).toBe(true)
        expect(fields.has('style.background'), `${type} 区域外观不再写外层 style.background`).toBe(false)
      } else {
        for (const key of ['style.width', 'style.height', 'style.background', 'style.color', 'className']) {
          expect(fields.has(key), `${type} 外观缺少 ${key}`).toBe(true)
        }
      }
      expect([...fields.keys()].some((name) => name.startsWith('__editorState'))).toBe(false)
      for (const key of ['hidden', 'disabled', 'visibleOn', 'disabledOn']) {
        expect(fields.has(key), `${type} 外观仍含状态字段 ${key}`).toBe(false)
      }
      const allTabs = body[0].tabs as SchemaObject[]
      const propertyTab = allTabs.find((tab) => (type === 'crud' ? tab.title === '其他' : tab.title === '属性'))!
      const propertyFields = fieldMap(propertyTab.body as SchemaObject[])
      expect(propertyFields.get('visible')?.type, `${type} 属性可见`).toBe('switch')
      expect(propertyFields.get('visibleOn')?.name, `${type} 属性条件`).toBe('visibleOn')
    }
  })
})
