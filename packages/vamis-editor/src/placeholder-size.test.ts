import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { injectRegionPlaceholders } from './preview'
import { REGION_LABELS } from './tree'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value))
}

describe('ED-NP2-06 container empty placeholders label, width and height', () => {
  it('maps REGION_LABELS items to 子节点集合 and fills flex width with 23px inner bar and 34px owner min-height', () => {
    expect(REGION_LABELS.items).toBe('子节点集合')
    const root: SchemaObject = {
      type: 'page',
      body: [
        { type: 'flex', items: [] },
        { type: 'container', body: [] },
        { type: 'panel', body: [] },
        { type: 'tabs', tabs: [{ title: 'A', body: [] }] },
        { type: 'collapse', title: 'C', body: [] },
      ],
    }
    const snapshot = clone(root)
    const regionsByPath: Record<string, Array<{ key: string; label: string }>> = {
      'body.0': [{ key: 'items', label: 'items' }],
      'body.1': [{ key: 'body', label: '内容区' }],
      'body.2': [{ key: 'body', label: '内容区' }, { key: 'actions', label: '按钮组' }],
      'body.3': [{ key: 'body', label: '内容区' }],
      'body.4': [{ key: 'body', label: '内容区' }],
    }
    const manager = {
      getNodeByPath(path: string) {
        if (path === 'body.3.tabs.0') return { path, info: { regions: [] } } as never
        return regionsByPath[path] ? ({ path, info: { regions: regionsByPath[path] } } as never) : undefined
      },
    }
    injectRegionPlaceholders(root, manager, { activePath: 'outside-sibling' })

    const flexItem = (root.body as SchemaObject[])[0].items as SchemaObject[]
    expect(flexItem).toHaveLength(1)
    expect(flexItem[0].tpl).toContain('>子节点集合<')
    expect(flexItem[0].tpl).toContain('data-editor-region="items"')
    expect(flexItem[0].tpl).toContain('height:23px')
    expect(flexItem[0].style).toMatchObject({ width: '100%', flex: '1 1 100%', minHeight: '0px' })
    expect(String(flexItem[0].className)).toContain('vamis-editor-placeholder--flex')

    const containerBody = (root.body as SchemaObject[])[1].body as SchemaObject[]
    expect(containerBody[0].tpl).toContain('height:34px')
    expect(containerBody[0].tpl).toContain('min-height:34px')

    const panelBody = (root.body as SchemaObject[])[2].body as SchemaObject[]
    expect(panelBody[0].tpl).toContain('height:23px')
    // Panel actions 仍不注入占位
    expect((root.body as SchemaObject[])[2].actions).toBeUndefined()

    const tabBody = ((root.body as SchemaObject[])[3].tabs as SchemaObject[])[0].body as SchemaObject[]
    expect(tabBody[0].tpl).toContain('>内容区<')
    expect(tabBody[0].tpl).toContain('height:23px')

    const collapseBody = (root.body as SchemaObject[])[4].body as SchemaObject[]
    expect(collapseBody[0].tpl).toContain('height:20px')
    expect(collapseBody[0].tpl).toContain('min-height:20px')

    // 源业务 Schema 完全未污染
    expect((snapshot.body as SchemaObject[])[0]).toEqual({ type: 'flex', items: [] })
  })
})
