import { describe, expect, it } from 'vitest'
import type { EditorNode } from './manager'
import { buildOutlineNodes, collectDialogEntries, filterOutlineNodes } from './tree'

function mockNode(partial: Record<string, any> = {}): EditorNode {
  const children = (partial.children || []) as EditorNode[]
  return {
    id: partial.id || partial.path || 'node',
    path: partial.path ?? '',
    schemaPath: partial.path ?? '',
    schema: partial.schema || { type: partial.type || 'container' },
    label: partial.label || partial.type || 'node',
    type: partial.type || partial.schema?.type || 'object',
    parent: undefined,
    region: partial.region || '',
    index: partial.index || 0,
    removable: true,
    draggable: true,
    moveable: true,
    duplicatable: true,
    replaceable: true,
    ...partial,
    children,
  } as unknown as EditorNode
}

function makePageTree() {
  const submit = mockNode({
    id: 'btn-submit',
    path: 'body.0.actions.0',
    type: 'button',
    region: 'actions',
    label: 'Submit',
    schema: { type: 'button', label: '提交' },
    info: { name: '按钮' } as any,
  })
  const inputName = mockNode({
    id: 'input-name',
    path: 'body.0.body.0',
    type: 'input-text',
    region: 'body',
    label: 'Name',
    schema: { type: 'input-text', name: 'name', label: 'Name' },
    info: { name: '文本框' } as any,
  })
  const switchItem = mockNode({
    id: 'input-switch',
    path: 'body.0.body.1',
    type: 'switch',
    region: 'body',
    label: 'Enabled',
    schema: { type: 'switch', name: 'enabled', label: '开关' },
    info: { name: '开关' } as any,
  })
  const form = mockNode({
    id: 'form-1',
    path: 'body.0',
    type: 'form',
    region: 'body',
    label: '表单',
    schema: { type: 'form', body: [], actions: [] },
    info: {
      name: '表单',
      regions: [
        { key: 'body', label: '表单集合' },
        { key: 'actions', label: '操作区' },
      ],
    } as any,
    children: [inputName, switchItem, submit],
  })
  const asideLink = mockNode({
    id: 'aside-link',
    path: 'aside.0',
    type: 'nav',
    region: 'aside',
    label: '导航',
    schema: { type: 'nav' },
    info: { name: '导航' } as any,
  })
  const page = mockNode({
    id: 'page-1',
    path: '',
    type: 'page',
    label: '页面',
    schema: { type: 'page', regions: ['body', 'aside', 'toolbar'] },
    info: {
      name: '页面',
      regions: [
        {
          key: 'body',
          label: '内容区',
          hiddenOn: (s: any) => Array.isArray(s.regions) && !s.regions.includes('body'),
        },
        {
          key: 'aside',
          label: '边栏',
          hiddenOn: (s: any) => Array.isArray(s.regions) && !s.regions.includes('aside'),
        },
        {
          key: 'toolbar',
          label: '工具栏',
          hiddenOn: (s: any) => Array.isArray(s.regions) && !s.regions.includes('toolbar'),
        },
      ],
    } as any,
    children: [form, asideLink],
  })
  return { page, form, inputName, switchItem, submit, asideLink }
}

describe('outline tree pure helpers', () => {
  it('buildOutlineNodes creates Chinese labels and virtual region nodes in region order', () => {
    const { page } = makePageTree()
    const outline = buildOutlineNodes([page], (node) => node.info?.name || node.label)
    expect(outline).toHaveLength(1)
    expect(outline[0].label).toBe('页面')
    expect(outline[0].isRegion).toBeFalsy()

    const pageRegions = outline[0].children
    expect(pageRegions.map((n) => n.label)).toEqual(['内容区', '边栏', '工具栏'])
    expect(pageRegions.every((n) => n.isRegion === true)).toBe(true)
    expect(pageRegions.map((n) => n.regionKey)).toEqual(['body', 'aside', 'toolbar'])
    expect(pageRegions[0].path).toBe('::region:body')
    expect(pageRegions[0].parentPath).toBe('')

    const formOutline = pageRegions[0].children.find((n) => n.label === '表单')
    expect(formOutline).toBeTruthy()
    expect(formOutline!.isRegion).toBeFalsy()
    const formRegions = formOutline!.children
    expect(formRegions.map((n) => n.label)).toEqual(['表单集合', '操作区'])
    expect(formRegions[0].isRegion).toBe(true)
    expect(formRegions[0].children.map((n) => n.label)).toEqual(['文本框', '开关'])
    expect(formRegions[1].children.map((n) => n.label)).toEqual(['按钮'])

    expect(pageRegions[1].children.map((n) => n.label)).toEqual(['导航'])
    expect(pageRegions[2].children).toEqual([])
  })

  it('buildOutlineNodes omits hidden regions and falls back to REGION_LABELS', () => {
    const { page } = makePageTree()
    page.schema = { type: 'page', regions: ['body'] }
    const outline = buildOutlineNodes([page], (node) => node.info?.name || node.label)
    const regionRows = outline[0].children.filter((n) => n.isRegion)
    expect(regionRows.map((n) => n.label)).toEqual(['内容区'])
    expect(regionRows.some((n) => n.regionKey === 'aside' || n.regionKey === 'toolbar')).toBe(false)
    expect(outline[0].children.map((n) => n.label)).toEqual(['内容区', '导航'])

    const emptyLabelNode = mockNode({
      id: 'p2',
      path: '',
      schema: { type: 'panel' },
      info: { name: '面板', regions: [{ key: 'body', label: '' }] } as any,
    })
    const fallback = buildOutlineNodes([emptyLabelNode])
    expect(fallback[0].children[0].label).toBe('内容区')
    expect(fallback[0].children[0].isRegion).toBe(true)
  })

  it('filterOutlineNodes keeps matching nodes and their ancestors, pruning unrelated branches', () => {
    const { page } = makePageTree()
    const outline = buildOutlineNodes([page], (node) => node.info?.name || node.label)

    expect(filterOutlineNodes(outline, '')).toBe(outline)
    expect(filterOutlineNodes(outline, '   ')).toBe(outline)

    const filtered = filterOutlineNodes(outline, '文本')
    expect(filtered).toHaveLength(1)
    expect(filtered[0].label).toBe('页面')
    expect(filtered[0].children.map((n) => n.label)).toEqual(['内容区'])
    const formNode = filtered[0].children[0].children[0]
    expect(formNode.label).toBe('表单')
    expect(formNode.children.map((n) => n.label)).toEqual(['表单集合'])
    expect(formNode.children[0].children.map((n) => n.label)).toEqual(['文本框'])

    expect(filterOutlineNodes(outline, '不存在的组件xyz')).toEqual([])
  })

  it('collectDialogEntries collects schema.dialog, drawer nodes and onEvent dialog actions with real paths', () => {
    const dialogButton = mockNode({
      id: 'btn-dialog',
      path: 'body.0',
      type: 'button',
      region: 'body',
      label: '弹窗按钮',
      schema: { type: 'button', label: '打开', dialog: { type: 'dialog', title: '确认配置' } },
      info: { name: '按钮' } as any,
    })
    const drawerNode = mockNode({
      id: 'drawer-1',
      path: 'body.1',
      type: 'drawer',
      region: 'body',
      label: '抽屉节点',
      schema: { type: 'drawer', title: '详情抽屉' },
      info: { name: '抽屉' } as any,
    })
    const eventNode = mockNode({
      id: 'btn-event',
      path: 'body.2',
      type: 'button',
      region: 'body',
      label: '事件按钮',
      schema: {
        type: 'button',
        onEvent: {
          click: { actions: [{ actionType: 'dialog', dialog: { title: '内嵌' } }, { actionType: 'toast' }] },
        },
      },
      info: { name: '按钮' } as any,
    })
    const root = mockNode({
      id: 'root',
      path: '',
      type: 'page',
      schema: { type: 'page', body: [] },
      children: [dialogButton, drawerNode, eventNode],
    })
    const realPaths = new Set<string>()
    const walk = (node: EditorNode) => {
      realPaths.add(node.path)
      node.children.forEach(walk)
    }
    walk(root)

    const entries = collectDialogEntries(root)
    expect(entries.length).toBeGreaterThanOrEqual(3)
    expect(entries.some((e) => e.label.includes('确认配置'))).toBe(true)
    expect(entries.some((e) => e.label.includes('详情抽屉'))).toBe(true)
    expect(entries.some((e) => e.label === '事件触发弹窗')).toBe(true)
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length)
    for (const entry of entries) {
      expect(entry.label).toBeTruthy()
      expect(realPaths.has(entry.path)).toBe(true)
    }
  })
})
