import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { PagePlugin, TableColumnPlugin, panelFor } from './builtins'
import { panelBodyForType } from './panels'
import { paletteGroups } from './palette'

function collectFields(value: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (Array.isArray(value)) {
    for (const item of value) collectFields(item, out)
    return out
  }
  if (!value || typeof value !== 'object') return out
  const node = value as SchemaObject
  if (typeof node.name === 'string' && node.name) out.push(node)
  if (Array.isArray(node.body)) collectFields(node.body, out)
  if (Array.isArray(node.tabs)) collectFields(node.tabs, out)
  return out
}

function tabBodyOf(panelBody: SchemaObject[] | undefined, title: string): SchemaObject[] {
  const tabsRoot = (panelBody || []).find((node) => node.type === 'tabs') as SchemaObject | undefined
  const tabs = Array.isArray(tabsRoot?.tabs) ? (tabsRoot!.tabs as SchemaObject[]) : []
  const tab = tabs.find((item) => item.title === title)
  return Array.isArray(tab?.body) ? (tab!.body as SchemaObject[]) : []
}

describe('table column editor info and dynamic panel tabs metadata', () => {
  it('attaches TableColumnPlugin info and panel with label field to table column nodes', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'table',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'name', label: '姓名', sortable: true },
          { type: 'text', name: 'status', label: '状态' },
        ],
        body: [],
      },
    )
    const colNode = manager.getNodeByPath('columns.0')
    expect(colNode).toBeTruthy()
    expect(colNode!.label).toBe('ID列')
    expect(colNode!.replaceable).toBe(false)
    expect(colNode!.removable).toBe(false)
    expect(colNode!.info).toBeDefined()
    expect(colNode!.info!.plugin).toBeInstanceOf(TableColumnPlugin)
    expect(colNode!.info!.name).toBe('ID列')

    const typedCol = manager.getNodeByPath('columns.2')
    expect(typedCol?.info?.plugin).toBeInstanceOf(TableColumnPlugin)
    expect(typedCol?.label).toBe('状态列')

    manager.setActiveId(colNode!.id)
    expect(manager.state.panels.length).toBeGreaterThan(0)
    const panelBody = manager.state.panels[0].body as SchemaObject[]
    const fields = collectFields(panelBody)
    expect(fields.some((field) => field.name === 'label')).toBe(true)
    expect(fields.some((field) => field.name === 'name')).toBe(true)
    expect(fields.some((field) => field.name === 'width')).toBe(true)
    expect(fields.some((field) => field.name === 'align')).toBe(true)
    expect(fields.some((field) => field.name === 'sortable')).toBe(true)
    expect(fields.some((field) => field.name === 'fixed')).toBe(true)
  })

  it('updates column label via updateField and writes back to schema columns', () => {
    const manager = new EditorManager(
      {},
      { type: 'table', columns: [{ name: 'id', label: 'ID' }], body: [] },
    )
    const colNode = manager.getNodeByPath('columns.0')!
    manager.setActiveId(colNode.id)
    const updated = manager.updateField(colNode.id, 'label', '编号')
    expect(updated).not.toBe(false)
    expect(((manager.value.columns as SchemaObject[])[0]).label).toBe('编号')
    expect(manager.getNodeByPath('columns.0')?.label).toBe('编号列')
  })

  it('does not claim columns of non-table containers as table columns', () => {
    const manager = new EditorManager(
      {},
      {
        type: 'input-table',
        columns: [{ type: 'input-text', name: 'title', label: '标题' }],
      },
    )
    const colNode = manager.getNodeByPath('columns.0')
    expect(colNode).toBeTruthy()
    expect(colNode!.info?.plugin).not.toBeInstanceOf(TableColumnPlugin)
  })

  it('adds common 状态 group to Page 属性 tab and keeps default 外观 free of hidden switch', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const pagePlugin = new PagePlugin(manager)
    const propBody = tabBodyOf(pagePlugin.panelBody, '属性')
    const appearanceBody = tabBodyOf(pagePlugin.panelBody, '外观')
    const stateGroup = propBody.find((node) => node.title === '状态') as SchemaObject | undefined
    expect(stateGroup).toBeTruthy()
    const stateNames = collectFields(stateGroup!.body).map((field) => field.name)
    expect(stateNames).toContain('visible')
    expect(stateNames).toContain('visibleOn')

    const propNames = collectFields(propBody).map((field) => field.name)
    expect(new Set(propNames).size).toBe(propNames.length)
    expect(collectFields(appearanceBody).some((field) => field.name === 'hidden')).toBe(false)
    const basicGroup = appearanceBody.find((group) => group.title === '基本样式') as SchemaObject | undefined
    expect(basicGroup).toBeTruthy()
    const themeFields = (basicGroup!.body as SchemaObject[]).find((node) => node.type === 'theme-base-fields')
    expect(themeFields).toBeTruthy()
    const baseNames = (themeFields!.fieldConfigs as Array<{ baseName: string }>).map((item) => item.baseName)
    expect(baseNames).toContain('themeCss.baseControlClassName.background')
    expect(collectFields(appearanceBody).some((field) => field.name === 'style.background')).toBe(false)
    expect(JSON.stringify(appearanceBody)).not.toContain('"style.background"')
  })

  it('panelFor fallback has unique 属性 names, no editable type field and appends 状态 group', () => {
    const nonDedicatedPaletteType = paletteGroups
      .flatMap((group) => group.items)
      .map((item) => item.type)
      .find((type) => !panelBodyForType(type))
    const types = ['unknown-fallback-widget-x', ...(nonDedicatedPaletteType ? [nonDedicatedPaletteType] : [])]
    for (const type of types) {
      const body = panelFor(type)
      const propFields = collectFields(tabBodyOf(body, '属性'))
      const names = propFields.map((field) => String(field.name))
      expect(new Set(names).size).toBe(names.length)
      expect(names).not.toContain('type')
      expect(propFields.length).toBeGreaterThan(0)
      const propBody = tabBodyOf(body, '属性')
      expect(propBody.some((node) => node.title === '状态')).toBe(true)
      expect(collectFields(tabBodyOf(body, '外观')).some((field) => field.name === 'hidden')).toBe(false)
    }
  })

  it('keeps TableColumnPlugin out of available palette renderers', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    expect(manager.state.availableRenderers.some((item) => item.rendererName === '__table-column')).toBe(false)
    expect(manager.buildRenderers().some((item) => item.rendererName === '__table-column')).toBe(false)
  })
})
