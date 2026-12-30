import { describe, expect, it } from 'vitest'
import { getNodeAt, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  annotateEditorChildPaths,
  mergeExtraChildCollections,
} from './child-collections'
import { ensurePreviewNodeIds, injectRegionPlaceholders } from './preview'

function slotExtra(schema: SchemaObject) {
  const out: Array<{ key: string; nodes: any[] }> = []
  for (const key of ['left', 'right', 'pages']) {
    const raw = schema[key]
    if (Array.isArray(raw) && raw.length) out.push({ key, nodes: raw })
    else if (raw && typeof raw === 'object') out.push({ key, nodes: [raw as any] })
  }
  if (!schema.type && schema.schema && typeof schema.schema === 'object' && !Array.isArray(schema.schema)) {
    out.push({ key: 'schema', nodes: [schema.schema as any] })
  }
  return out
}

describe('编辑器通用扩展子集合（extraChildCollections）', () => {
  it('mergeExtraChildCollections 保留默认键不重复、保持数组下标引用', () => {
    const arr = [{ type: 'tpl', tpl: 'A' }, 'plain-string', { type: 'tpl', tpl: 'C' }]
    const schema: SchemaObject = { type: 'custom', body: [arr[0]], left: arr }
    const merged = mergeExtraChildCollections(schema, [
      () => [{ key: 'body', nodes: [schema] }, { key: 'left', nodes: arr }],
    ])
    const left = merged.find((c) => c.key === 'left')
    expect(merged.filter((c) => c.key === 'body')).toHaveLength(1)
    expect(left?.nodes).toBe(arr)
    expect(left?.nodes[2]).toBe(arr[2])
  })

  it('annotateEditorChildPaths 为扩展插槽节点标注精确 key.index 路径', () => {
    const schema: SchemaObject = {
      type: 'custom',
      left: { type: 'input-text', label: '左槽' },
      pages: [{ label: 'P1', schema: { type: 'page', body: [{ type: 'button', label: 'B1' }] } }],
    }
    annotateEditorChildPaths(schema, (s) => mergeExtraChildCollections(s, [slotExtra]))
    expect(schema.left && (schema.left as SchemaObject).__editorPath).toBe('left.0')
    const pageItem = (schema.pages as SchemaObject[])[0]
    const pageSchema = pageItem.schema as SchemaObject
    expect(pageItem.__editorPath).toBe('pages.0')
    expect(pageSchema.__editorPath).toBe('pages.0.schema.0')
    expect((pageSchema.body as SchemaObject[])[0].__editorPath).toBe('pages.0.schema.0.body.0')
    // 与 core getNodeAt 的路径解析完全对得上（每对 key.index 递增，单对象 schema 经 asArray 包一层取 [0]）
    expect(getNodeAt(schema, 'pages.0.schema.0')).toBe(pageSchema)
    expect(getNodeAt(schema, 'pages.0.schema.0.body.0')).toBe((pageSchema.body as SchemaObject[])[0])
  })

  it('EditorManager 索引扩展插槽与 pages[].schema，单对象 schema 根不被集合 splice 破坏', () => {
    const schema: SchemaObject = {
      type: 'shell-x',
      left: { type: 'input-text', label: '左标签', name: 'a' },
      pages: [
        {
          label: '首页',
          url: '/home',
          schema: { type: 'page', title: '首页标题', body: [{ type: 'button', label: '按钮甲' }] },
        },
      ],
    }
    class ShellPlugin extends BasePlugin {
      extraChildCollections = slotExtra
    }
    const manager = new EditorManager(
      {
        extraChildCollections: slotExtra,
        plugins: [ShellPlugin],
      },
      schema,
    )

    const leftNode = manager.getNodeByPath('left.0')
    expect(leftNode).toBeTruthy()
    expect(leftNode!.path).toBe('left.0')
    expect(leftNode!.region).toBe('left')

    manager.updateField(leftNode!.id, 'label', '新左标签')
    expect((manager.state.schema.left as SchemaObject).label).toBe('新左标签')
    manager.undo()
    expect((manager.state.schema.left as SchemaObject).label).toBe('左标签')
    manager.redo()
    expect((manager.state.schema.left as SchemaObject).label).toBe('新左标签')

    const pageSchemaNode = manager.getNodeByPath('pages.0.schema.0')
    expect(pageSchemaNode).toBeTruthy()
    expect(pageSchemaNode!.removable).toBe(false)
    expect(pageSchemaNode!.moveable).toBe(false)
    expect(pageSchemaNode!.duplicatable).toBe(false)
    expect(pageSchemaNode!.replaceable).toBe(false)

    // 针对单对象 schema 根的删除/移动/替换/复制均被拒绝，schema 不变成数组
    expect(manager.del(pageSchemaNode!.id)).toBe(false)
    expect(manager.replaceChild(pageSchemaNode!.id, { type: 'tpl', tpl: 'x' })).toBe(false)
    expect(manager.duplicate(pageSchemaNode!.id)).toBeNull()
    expect(Array.isArray((manager.state.schema.pages as SchemaObject[])[0].schema)).toBe(false)

    // 页面内容根本身的普通字段更新与内部子组件增删正常
    expect(manager.updateField(pageSchemaNode!.id, 'title', '改名后标题')).toBe(true)
    const pages0 = (manager.state.schema.pages as SchemaObject[])[0]
    expect((pages0.schema as SchemaObject).title).toBe('改名后标题')

    const added = manager.addChild(pageSchemaNode!.id, 'body', { type: 'button', label: '新增按钮' })
    expect(added).toBeTruthy()
    expect(added!.path).toBe('pages.0.schema.0.body.1')
    expect(getNodeAt(manager.state.schema, added!.path).label).toBe('新增按钮')
    const freshAfterAdd = (manager.state.schema.pages as SchemaObject[])[0]
    expect(((freshAfterAdd.schema as SchemaObject).body as SchemaObject[])).toHaveLength(2)
    expect(manager.del(added!.id)).toBe(true)
    const freshAfterDel = (manager.state.schema.pages as SchemaObject[])[0]
    expect(((freshAfterDel.schema as SchemaObject).body as SchemaObject[])).toHaveLength(1)
    expect(Array.isArray(freshAfterDel.schema)).toBe(false)

    // 导出值不含 $$id
    expect(JSON.stringify(manager.value)).not.toContain('$$id')
    manager.dispose()
  })

  it('panelChangeValue 保持精确写入值不额外塞 $$id；setSchema / addChild 后嵌套节点完整入索引', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const rootId = String(manager.state.schema.$$id)
    const next = {
      ...manager.state.schema,
      body: [{ type: 'container', body: [{ type: 'button', label: '深按钮' }] }],
    }
    expect(manager.panelChangeValue(next, undefined, rootId)).toBe(true)
    // panelChangeValue 原样提交面板值（不为按钮字段硬塞内部 $$id），导出值也不含 $$id
    const container = (manager.state.schema.body as SchemaObject[])[0]
    const button = (container.body as SchemaObject[])[0]
    expect(button.label).toBe('深按钮')
    expect('$$id' in button).toBe(false)
    expect(JSON.stringify(manager.value)).not.toContain('$$id')

    manager.setSchema(next)
    expect(manager.getNodeByPath('body.0.body.0')?.schema.label).toBe('深按钮')

    const added = manager.addChild(rootId, 'body', { type: 'button', label: '追加密钮' })
    expect(added).toBeTruthy()
    expect(manager.getNodeById(added!.id)?.schema.label).toBe('追加密钮')
    manager.dispose()
  })

  it('预览辅助函数使用扩展子集合遍历自定义插槽子节点', () => {
    const root: SchemaObject = {
      type: 'custom',
      left: { type: 'input-text' },
      body: [],
    }
    ensurePreviewNodeIds(root, (s) => slotExtra(s))
    expect((root.left as SchemaObject).id).toBeTruthy()
    injectRegionPlaceholders(
      root,
      { getNodeByPath: () => ({ info: { regions: [{ key: 'left', label: '左侧' }] } } as any) },
      {},
      undefined,
      (s) => slotExtra(s),
    )
    expect(root.left).toBeTruthy()
  })
})
