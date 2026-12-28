import { beforeAll, describe, expect, it } from 'vitest'
import { registerRenderer, resolveRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildFallbackPanelBody, FallbackMetadataPlugin } from './fallback-plugin'
import { EditorManager } from './manager'
import { PagePlugin } from './builtins'

function collectFieldNames(root: unknown): string[] {
  const names: string[] = []
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    if (!value || typeof value !== 'object') return
    const node = value as SchemaObject
    if (node.type !== 'tabs' && typeof node.name === 'string' && node.name) names.push(node.name)
    for (const key of ['body', 'tabs', 'controls', 'items']) {
      if (Array.isArray(node[key])) visit(node[key])
    }
  }
  visit(root)
  return names
}

function tabByTitle(body: SchemaObject[], title: string): SchemaObject {
  const tabs = body[0].tabs as SchemaObject[]
  return tabs.find((tab) => tab.title === title)!
}

function groupByTitle(body: SchemaObject[], title: string): SchemaObject | undefined {
  return body.find((group) => group.title === title)
}

describe('FallbackMetadataPlugin', () => {
  beforeAll(() => {
    if (!resolveRenderer('list')) {
      registerRenderer({ type: 'list', component: { render: () => null } })
    }
  })

  it('builds 属性/外观/事件 tabs with unique field names and real scalar inputs', () => {
    const schemas: Array<[string, SchemaObject]> = [
      ['input-kvs', { type: 'input-kvs', name: 'kvs', label: '键值对' }],
      ['list', { type: 'list', source: [{ a: 1 }], listItem: {}, visible: false }],
      ['formula', { type: 'formula', formula: '1+1', name: 'f' }],
    ]

    for (const [type, schema] of schemas) {
      const body = buildFallbackPanelBody(type, schema)
      expect(body[0].type).toBe('tabs')
      const tabs = body[0].tabs as SchemaObject[]
      expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])

      const propBody = tabByTitle(body, '属性').body as SchemaObject[]
      const state = groupByTitle(propBody, '状态')
      expect(state).toBeTruthy()
      const stateNames = (state!.body as SchemaObject[]).map((field) => field.name)
      expect(stateNames).toContain('visible')
      expect(stateNames).toContain('visibleOn')

      const basic = groupByTitle(propBody, '基本')
      const basicFields = (basic?.body as SchemaObject[] | undefined) || []
      const basicNames = basicFields.map((field) => field.name)
      if (type === 'input-kvs') {
        expect(basicNames).toEqual(expect.arrayContaining(['name', 'label']))
      }
      if (type === 'formula') {
        expect(basicNames).toEqual(expect.arrayContaining(['formula', 'name']))
      }
      if (type === 'list') {
        expect(basicNames).not.toContain('source')
        expect(basicNames).not.toContain('listItem')
        expect(basicNames).not.toContain('visible')
      }

      const names = collectFieldNames(body)
      expect(new Set(names).size, `${type} 面板 name 重复: ${names.join(',')}`).toBe(names.length)
      expect(names.filter((name) => name === 'visible')).toHaveLength(1)
      expect(names).toContain('className')
      expect(names).toContain('onEvent')
    }
  })

  it('returns fallback renderer info, no sub renderers and last order', () => {
    const manager = new EditorManager({ disableBultinPlugin: true }, { type: 'page', body: [] })
    const plugin = new FallbackMetadataPlugin(manager)
    const info = plugin.getRendererInfo({
      renderer: { type: 'list' },
      schema: { type: 'list' },
    } as never)

    expect(info).toBeTruthy()
    expect(info!.name).toBeTruthy()
    expect(info!.rendererName).toBe('list')
    expect(plugin.buildSubRenderers()).toEqual([])
    expect(plugin.order).toBe(100000)
    expect(plugin.order).toBeGreaterThan(new PagePlugin(manager).order || 0)
    expect(plugin.disabledRendererPlugin).toBe(true)
    expect(
      plugin.getRendererInfo({
        renderer: { type: '__table-column' },
        schema: { type: '__table-column' },
      } as never),
    ).toBeUndefined()
  })

  it('integrates with EditorManager as last-resort info and config panel provider', () => {
    registerRenderer({ type: 'fallback-only-demo', component: { render: () => null } })
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'fallback-only-demo' }, { type: 'fallback-only-demo' }] },
    )

    // list 已迁入 B-DispCard 契约专用面板，fallback 集成夹具改用无内建插件的自定义渲染器。
    const listRenderer = resolveRenderer('fallback-only-demo')!
    const listSchema = manager.getNodeByPath('body.0')!.schema
    const info = manager.getEditorInfo(listRenderer, 'body.0', listSchema)
    expect(info).toBeTruthy()
    expect(info!.plugin).toBeInstanceOf(FallbackMetadataPlugin)

    const demoRenderer = resolveRenderer('fallback-only-demo')!
    const demoNode = manager.getNodeByPath('body.1')!
    const demoInfo = manager.getEditorInfo(demoRenderer, 'body.1', demoNode.schema)
    expect(demoInfo?.plugin).toBeInstanceOf(FallbackMetadataPlugin)

    manager.setActiveId(demoNode.id)
    const configPanel = manager.state.panels.find((panel) => panel.key === 'config')
    expect(configPanel).toBeTruthy()
    expect(configPanel!.title).toBe('属性')
    const body = configPanel!.body as SchemaObject[]
    expect((body[0].tabs as SchemaObject[]).map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
    expect(manager.state.availableRenderers.some((item) => item.plugin instanceof FallbackMetadataPlugin)).toBe(
      false,
    )
  })
})
