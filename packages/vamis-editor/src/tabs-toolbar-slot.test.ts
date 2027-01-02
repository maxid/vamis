// @vitest-environment happy-dom
import { beforeAll, describe, expect, it } from 'vitest'
import { cloneSchema, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import './builtins'
import { EditorManager } from './manager'
import { annotateEditorChildPaths } from './child-collections'
import { buildOutlineNodes, type OutlineNode } from './tree'
import { buildPanelBody } from './panel-metadata'
import { buildPanelData, collectPanelFields, convertPanelWriteValue } from './panel-data'

beforeAll(() => {
  for (const type of ['page', 'tabs', 'button', 'input-date-range', 'tpl']) {
    registerRenderer({ type, component: { render: () => null } })
  }
})

function createManager(tabsExtra: Record<string, unknown> = {}) {
  return new EditorManager(
    { autoFocus: true },
    {
      type: 'page',
      body: [
        {
          type: 'tabs',
          tabsMode: 'line',
          toolbar: [
            { type: 'button', label: '今日' },
            { type: 'input-date-range', name: 'range', label: false },
          ],
          tabs: [
            { title: '销售额', body: [{ type: 'tpl', tpl: '销售额内容' }] },
            { title: '访问量', body: [{ type: 'tpl', tpl: '访问量内容' }] },
          ],
          ...tabsExtra,
        },
      ],
    },
  )
}

function findOutlineByPath(nodes: OutlineNode[], path: string): OutlineNode | undefined {
  for (const node of nodes) {
    if (node.path === path) return node
    const hit = findOutlineByPath(node.children, path)
    if (hit) return hit
  }
  return undefined
}

describe('tabs toolbar 作为契约插槽的设计器同步', () => {
  it('索引 toolbar 子节点为真实 EditorNode、预览克隆体标注 __editorPath 且大纲归入工具栏分组', () => {
    const manager = createManager()
    const first = manager.getNodeByPath('body.0.toolbar.0')
    const second = manager.getNodeByPath('body.0.toolbar.1')
    expect(first).toBeTruthy()
    expect(second).toBeTruthy()
    expect(first!.region).toBe('toolbar')
    expect(first!.parent?.path).toBe('body.0')
    expect(second!.region).toBe('toolbar')
    expect(second!.schema.name).toBe('range')
    expect(manager.getNodeById(first!.id)?.path).toBe('body.0.toolbar.0')

    // 原 tabs[i].body 索引不受影响
    expect(manager.getNodeByPath('body.0.tabs.0.body.0')?.schema.tpl).toBe('销售额内容')

    const preview = annotateEditorChildPaths(cloneSchema(manager.state.schema), (s) => manager.resolveChildCollections(s))
    const previewTabs = (preview.body as SchemaObject[])[0]
    expect((previewTabs.toolbar as SchemaObject[])[0].__editorPath).toBe('body.0.toolbar.0')
    expect((previewTabs.toolbar as SchemaObject[])[1].__editorPath).toBe('body.0.toolbar.1')
    expect(((previewTabs.tabs as SchemaObject[])[0].body as SchemaObject[])[0].__editorPath).toBe('body.0.tabs.0.body.0')
    // 只标注克隆体，原始 Schema 零污染
    expect(JSON.stringify(manager.state.schema)).not.toContain('__editorPath')

    const rootNode = manager.getNodeByPath('')!
    const outline = buildOutlineNodes([rootNode])
    const toolbarRegion = findOutlineByPath(outline, 'body.0::region:toolbar')
    expect(toolbarRegion?.isRegion).toBe(true)
    expect(toolbarRegion?.label).toBe('工具栏')
    expect(toolbarRegion?.children.map((n) => n.path)).toEqual(['body.0.toolbar.0', 'body.0.toolbar.1'])
    expect(findOutlineByPath(outline, 'body.0.tabs.0.body.0')).toBeTruthy()

    // 导出 Schema 不含内部 $$id / __editorPath
    const exported = JSON.stringify(manager.value)
    expect(exported).not.toContain('$$id')
    expect(exported).not.toContain('__editorPath')
  })

  it('单对象 toolbar 以 toolbar.0 路径索引、原位替换保持单对象、删除后清理字段', () => {
    const manager = createManager({ toolbar: { type: 'button', label: '导出' } })
    const child = manager.getNodeByPath('body.0.toolbar.0')
    expect(child).toBeTruthy()
    expect(child!.region).toBe('toolbar')
    expect(child!.schema.label).toBe('导出')

    expect(manager.replaceChild(child!.id, { type: 'button', label: '导出报表' })).toBe(true)
    const replacedToolbar = (manager.value.body as SchemaObject[])[0].toolbar
    expect(Array.isArray(replacedToolbar)).toBe(false)
    expect(replacedToolbar).toMatchObject({ type: 'button', label: '导出报表' })

    const replacedId = manager.getNodeByPath('body.0.toolbar.0')!.id
    expect(manager.del(replacedId)).toBe(true)
    expect((manager.value.body as SchemaObject[])[0].toolbar).toBeUndefined()
    expect(manager.getNodeById(replacedId)).toBeUndefined()
  })

  it('addChild 插入工具栏区域返回真实节点并选中新节点，支持撤销重做与显式打开工具栏插入面板', () => {
    const manager = createManager()
    const tabsNode = manager.getNodeByPath('body.0')!
    manager.setActiveId(tabsNode.id)

    const added = manager.addChild(tabsNode.id, 'toolbar', { type: 'button', label: '本年' })
    expect(added).not.toBeNull()
    expect(added!.region).toBe('toolbar')
    expect(added!.path).toBe('body.0.toolbar.2')
    expect(manager.state.activeId).toBe(added!.id)
    expect((manager.value.body as SchemaObject[])[0].toolbar).toHaveLength(3)
    expect(((manager.value.body as SchemaObject[])[0].toolbar as SchemaObject[])[2].label).toBe('本年')

    manager.undo()
    expect((manager.value.body as SchemaObject[])[0].toolbar).toHaveLength(2)
    manager.redo()
    expect((manager.value.body as SchemaObject[])[0].toolbar).toHaveLength(3)

    manager.openInsertPanel({ mode: 'insert', targetId: tabsNode.id, region: 'toolbar' })
    expect(manager.state.insertPanelRequest).toMatchObject({ targetId: tabsNode.id, region: 'toolbar' })

    // 右键菜单「插入组件 → 工具栏」落到 toolbar 区域
    manager.openContextMenu(tabsNode.id, '', { x: 1, y: 2 })
    const insertMenu = manager.state.contextMenu?.menus.find((m) => m !== '|' && m.id === 'insert')
    const toolbarMenu = insertMenu && insertMenu !== '|' && 'children' in insertMenu
      ? insertMenu.children?.find((m) => m !== '|' && m.label === '工具栏')
      : undefined
    if (toolbarMenu && toolbarMenu !== '|') toolbarMenu.onSelect?.()
    expect(manager.state.insertPanelRequest).toMatchObject({ targetId: tabsNode.id, region: 'toolbar' })
  })

  it('属性面板 toolbar 为可编辑 JSON 控件，支持 JSON 写回与非法 JSON 拦截', () => {
    const schema = {
      type: 'tabs',
      toolbar: [{ type: 'button', label: '今日' }],
      tabs: [{ title: 'A', body: 'A' }],
    }
    const built = buildPanelBody('tabs', { schema })!
    const fields = collectPanelFields(built)
    const toolbarField = fields.get('toolbar')
    expect(toolbarField).toBeTruthy()
    expect(toolbarField!.type).toBe('json')
    expect(toolbarField!.__editorJson).toBe(true)

    const data = buildPanelData(fields, schema)
    expect(typeof data.toolbar).toBe('string')
    expect(JSON.parse(String(data.toolbar))).toEqual([{ type: 'button', label: '今日' }])

    const nextToolbar = [
      { type: 'button', label: '本周' },
      { type: 'input-date-range', name: 'range', label: false },
    ]
    const converted = convertPanelWriteValue(toolbarField, JSON.stringify(nextToolbar), data)
    expect(converted.ok).toBe(true)

    const manager = createManager({ toolbar: schema.toolbar })
    expect(manager.updateField(manager.getNodeByPath('body.0')!.id, 'toolbar', converted.value)).toBe(true)
    // D-03：panelChangeValue 保持原样精确提交、不额外注入 $$id；导出干净 Schema 重新载入（JSONPipeIn）后子节点完整索引
    expect((manager.value.body as SchemaObject[])[0].toolbar).toEqual(nextToolbar)
    manager.setSchema(manager.value)
    expect(manager.getNodeByPath('body.0.toolbar.1')?.schema.type).toBe('input-date-range')
    expect(manager.getNodeByPath('body.0.toolbar.1')?.region).toBe('toolbar')

    const invalid = convertPanelWriteValue(toolbarField, '[{broken', {})
    expect(invalid.ok).toBe(false)
  })
})
