import { describe, expect, it } from 'vitest'
import { annotateEditorPaths, type SchemaObject } from '@maxid-open/vamis-core'
import {
  applyActivePageRegionPlaceholders,
  injectRegionPlaceholders,
  placeholderParentPath,
  shouldInjectFormActionsPlaceholder,
  stripEditorPlaceholders,
} from './preview'
import type { EditorNode } from './manager'
import type { RendererInfo } from './plugin'

function node(path: string, regions: Array<{ key: string; label: string; placeholder?: string }>): EditorNode {
  return {
    id: path || 'root',
    path,
    schemaPath: path,
    schema: {},
    label: path,
    type: 'page',
    info: { regions } as RendererInfo,
    index: 0,
    children: [],
    removable: true,
    draggable: true,
    moveable: true,
    duplicatable: true,
    replaceable: true,
  }
}

function managerWith(nodes: EditorNode[]) {
  const map = new Map(nodes.map((item) => [item.path, item]))
  return { getNodeByPath: (path: string) => map.get(path) }
}

describe('region placeholders', () => {
  it('injects a placeholder into an empty body without mutating the source', () => {
    const schema: SchemaObject = { type: 'page', body: [{ type: 'container', body: [] }] }
    const before = JSON.stringify(schema)
    const inserted = injectRegionPlaceholders(schema, managerWith([node('', [{ key: 'body', label: '内容区' }]), node('body.0', [{ key: 'body', label: '内容区' }])]))
    expect(inserted).toEqual([{ path: 'body.0', region: 'body', label: '内容区' }])
    const body = (schema.body as SchemaObject[])[0].body as SchemaObject[]
    expect(body).toHaveLength(1)
    expect(body[0]).toMatchObject({ type: 'tpl', __editorPlaceholder: true, __editorPath: 'body.0', __editorRegion: 'body' })
    expect(body[0].tpl).toContain('vamis-editor-region-placeholder')
    expect(body[0].tpl).toContain('内容区')
    expect(before).toBe(JSON.stringify({ type: 'page', body: [{ type: 'container', body: [] }] }))
  })

  it('injects a root body placeholder when the page body is empty or missing', () => {
    const schema: SchemaObject = { type: 'page', body: [] }
    const inserted = injectRegionPlaceholders(schema, managerWith([node('', [{ key: 'body', label: '内容区', placeholder: '页面内容' }])]))
    expect(inserted).toEqual([{ path: '', region: 'body', label: '页面内容' }])
    expect((schema.body as SchemaObject[])[0].__editorPath).toBe('')
    const missing: SchemaObject = { type: 'page' }
    injectRegionPlaceholders(missing, managerWith([node('', [{ key: 'body', label: '内容区' }])]))
    expect(missing.body).toHaveLength(1)
  })

  it('injects a placeholder into an empty table-view cell body', () => {
    const schema: SchemaObject = {
      type: 'page',
      body: [
        {
          type: 'table-view',
          trs: [{ tds: [{ body: [] }, { body: [{ type: 'tpl', tpl: 'A' }] }] }, { tds: [{}] }],
        },
      ],
    }
    const inserted = injectRegionPlaceholders(
      schema,
      managerWith([
        node('', [{ key: 'body', label: '内容区' }]),
        node('body.0.trs.0.tds.0', []),
        node('body.0.trs.1.tds.0', []),
      ]),
    )
    expect(inserted).toEqual([
      { path: 'body.0.trs.0.tds.0', region: 'body', label: '单元格' },
      { path: 'body.0.trs.1.tds.0', region: 'body', label: '单元格' },
    ])
    const table = (schema.body as SchemaObject[])[0]
    const first = (table.trs as SchemaObject[])[0].tds as SchemaObject[]
    expect((first[0].body as SchemaObject[])[0]).toMatchObject({
      __editorPlaceholder: true,
      __editorPath: 'body.0.trs.0.tds.0',
      __editorRegion: 'body',
    })
    expect(first[1].body as SchemaObject[]).toHaveLength(1)
    expect(((table.trs as SchemaObject[])[1].tds as SchemaObject[])[0].body).toHaveLength(1)
  })

    it('does not inject into non-empty regions or non-content regions', () => {
    const schema: SchemaObject = {
      type: 'page',
      body: [{ type: 'table', columns: [{ name: 'a' }] }],
      toolbar: [],
    }
    const inserted = injectRegionPlaceholders(
      schema,
      managerWith([
        node('', [
          { key: 'toolbar', label: '工具栏' },
          { key: 'body', label: '内容区' },
        ]),
        node('body.0', [{ key: 'columns', label: 'columns' }]),
      ]),
    )
    expect(inserted).toEqual([])
    expect(schema.toolbar).toEqual([])
    expect((schema.body as SchemaObject[])[0].columns).toHaveLength(1)
  })

  it('adds a body placeholder to tab / step entries that have no renderer info', () => {
    const schema: SchemaObject = {
      type: 'tabs',
      tabs: [{ title: 'Tab 1', body: [] }],
    }
    const inserted = injectRegionPlaceholders(
      schema,
      managerWith([node('', [{ key: 'tabs', label: 'tabs' }]), node('tabs.0', [])]),
    )
    expect(inserted).toEqual([{ path: 'tabs.0', region: 'body', label: '内容区' }])
    const tabs = schema.tabs as SchemaObject[]
    expect(tabs[0].body).toHaveLength(1)
  })

  it('exposes the parent path and strips editor-only placeholder markers', () => {
    const placeholder = { type: 'tpl', __editorPlaceholder: true, __editorPath: 'body.0', __editorRegion: 'body' }
    expect(placeholderParentPath(placeholder)).toBe('body.0')
    expect(placeholderParentPath({ type: 'tpl' })).toBeUndefined()
    expect(stripEditorPlaceholders({ body: [placeholder] })).toEqual({ body: [{ type: 'tpl', __editorPath: 'body.0' }] })
  })
})


describe('page editor preview regions', () => {
  it('does not fake four regions or mount toolbar/aside when Page is not active', () => {
    const source: SchemaObject = {
      type: 'page',
      body: [{ type: 'form', title: '表单', body: [{ type: 'input-text' }] }],
    }
    const snapshot = JSON.stringify(source)
    for (const context of [{ activePath: null }, { activePath: 'body.0' }, { activePath: 'body.0.body.0' }, {}]) {
      const preview = JSON.parse(JSON.stringify(source)) as SchemaObject
      annotateEditorPaths(preview)
      applyActivePageRegionPlaceholders(preview, context)
      injectRegionPlaceholders(
        preview,
        managerWith([node('', [
          { key: 'toolbar', label: '工具栏' },
          { key: 'aside', label: '边栏', placeholder: '边栏内容' },
          { key: 'body', label: '内容区', placeholder: '页面内容' },
        ])]),
        context,
      )
      expect(preview.regions).toBeUndefined()
      expect(preview.aside).toBeUndefined()
      expect(preview.toolbar).toBeUndefined()
      expect(preview.title).toBeUndefined()
      expect(preview.body).toHaveLength(1)
    }
    expect(JSON.stringify(source)).toBe(snapshot)
  })

  it('mounts toolbar/aside placeholders only on the active Page clone and never on real schema', () => {
    const source: SchemaObject = {
      type: 'page',
      body: [{ type: 'form', title: '表单', body: [] }],
    }
    const snapshot = JSON.stringify(source)
    const preview = JSON.parse(JSON.stringify(source)) as SchemaObject
    annotateEditorPaths(preview)
    applyActivePageRegionPlaceholders(preview, { activePath: '' })
    injectRegionPlaceholders(
      preview,
      managerWith([node('', [{ key: 'body', label: '内容区', placeholder: '页面内容' }])]),
      { activePath: '' },
    )

    expect(preview.regions).toBeUndefined()
    expect(preview.aside).toHaveLength(1)
    expect((preview.aside as SchemaObject[])[0]).toMatchObject({ __editorPlaceholder: true, __editorPath: '', __editorRegion: 'aside' })
    expect(preview.toolbar).toHaveLength(1)
    expect((preview.toolbar as SchemaObject[])[0]).toMatchObject({ __editorPlaceholder: true, __editorPath: '', __editorRegion: 'toolbar' })
    expect(preview.title).toMatchObject({ tpl: '页面标题' })

    const dropPreview = JSON.parse(JSON.stringify(source)) as SchemaObject
    applyActivePageRegionPlaceholders(dropPreview, { activePath: null, dropPath: '' })
    expect(dropPreview.aside).toHaveLength(1)
    expect(dropPreview.toolbar).toHaveLength(1)

    expect(JSON.stringify(source)).toBe(snapshot)
    expect(source.aside).toBeUndefined()
    expect(source.toolbar).toBeUndefined()
    expect(source.regions).toBeUndefined()
  })

  it('honors explicit Page regions and never injects disabled aside/toolbar even when active', () => {
    const preview: SchemaObject = {
      type: 'page',
      title: '标题',
      regions: ['body'],
      body: [{ type: 'tpl', tpl: '正文内容' }],
    }
    annotateEditorPaths(preview)
    applyActivePageRegionPlaceholders(preview, { activePath: '' })
    expect(preview.regions).toEqual(['body'])
    expect(preview.aside).toBeUndefined()
    expect(preview.toolbar).toBeUndefined()
    expect(preview.title).toBe('标题')
    expect(preview.body).toHaveLength(1)

    const partial: SchemaObject = {
      type: 'page',
      regions: ['body', 'aside'],
      body: [{ type: 'tpl', tpl: '正文内容' }],
    }
    applyActivePageRegionPlaceholders(partial, { activePath: '' })
    expect(partial.regions).toEqual(['body', 'aside'])
    expect(partial.aside).toHaveLength(1)
    expect(partial.toolbar).toBeUndefined()
  })
})

describe('Form actions placeholder and persistent body placeholders', () => {
  const formRegions = [
    { key: 'body', label: '表单集合' },
    { key: 'actions', label: '操作区' },
  ]

  it('injects Form actions placeholder only when Form itself is active or drop target', () => {
    const base: SchemaObject = {
      type: 'page',
      body: [
        { type: 'form', title: '表单', body: [{ type: 'input-text', name: 'a' }] },
        { type: 'button', label: '兄弟按钮' },
      ],
    }
    const snapshot = JSON.stringify(base)
    const m = managerWith([
      node('', [{ key: 'body', label: '内容区' }]),
      node('body.0', formRegions),
      node('body.0.body.0', []),
      node('body.1', []),
    ])

    const activeClone = JSON.parse(JSON.stringify(base)) as SchemaObject
    const inserted = injectRegionPlaceholders(activeClone, m, { activePath: 'body.0' })
    expect(inserted).toContainEqual({ path: 'body.0', region: 'actions', label: '操作区' })
    const formActions = (activeClone.body as SchemaObject[])[0].actions as SchemaObject[]
    expect(formActions).toHaveLength(1)
    expect(formActions[0]).toMatchObject({ type: 'tpl', __editorPlaceholder: true, __editorRegion: 'actions', __editorPath: 'body.0' })
    expect(formActions[0].tpl).toContain('data-editor-region="actions"')
    expect(formActions[0].tpl).toContain('操作区')
    expect(shouldInjectFormActionsPlaceholder((activeClone.body as SchemaObject[])[0], 'body.0', { activePath: 'body.0' })).toBe(false)

    for (const activePath of ['body.1', 'body.0.body.0', null]) {
      const clone = JSON.parse(JSON.stringify(base)) as SchemaObject
      injectRegionPlaceholders(clone, m, { activePath, dropPath: null })
      expect((clone.body as SchemaObject[])[0].actions).toBeUndefined()
    }

    const dropClone = JSON.parse(JSON.stringify(base)) as SchemaObject
    injectRegionPlaceholders(dropClone, m, { activePath: 'body.1', dropPath: 'body.0' })
    expect(((dropClone.body as SchemaObject[])[0].actions as SchemaObject[])).toHaveLength(1)

    for (const { overrides, expected } of [
      { overrides: { wrapWithPanel: false }, expected: false },
      { overrides: { submitText: '' }, expected: false },
      { overrides: { actions: [{ type: 'button', label: '确定' }] }, expected: false },
      { overrides: { submitText: '保存' }, expected: true },
    ]) {
      const schema: SchemaObject = { type: 'form', body: [], ...overrides }
      expect(shouldInjectFormActionsPlaceholder(schema, 'body.0', { activePath: 'body.0' })).toBe(expected)
    }
    expect(JSON.stringify(base)).toBe(snapshot)
  })

  it('keeps Panel body / container body always-on placeholders while Panel actions stay hidden', () => {
    const schema: SchemaObject = {
      type: 'page',
      body: [
        { type: 'panel', title: '面板', body: [], actions: [] },
        { type: 'container', body: [] },
      ],
    }
    const inserted = injectRegionPlaceholders(
      schema,
      managerWith([
        node('', [{ key: 'body', label: '内容区' }]),
        node('body.0', [{ key: 'body', label: '内容区' }, { key: 'actions', label: '按钮组' }]),
        node('body.1', [{ key: 'body', label: '内容区' }]),
      ]),
      { activePath: null },
    )
    expect(inserted).toEqual([
      { path: 'body.0', region: 'body', label: '内容区' },
      { path: 'body.1', region: 'body', label: '内容区' },
    ])
    const panel = (schema.body as SchemaObject[])[0]
    expect(panel.actions).toEqual([])
  })
})
