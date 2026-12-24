import { describe, expect, it } from 'vitest'
import { annotateEditorPaths, type SchemaObject } from '@maxid-open/vamis-core'
import { injectRegionPlaceholders, placeholderParentPath, preparePageEditorRegions, stripEditorPlaceholders } from './preview'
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
  it('defaults desktop Page to header/toolbar/aside/body placeholders on a clone only', () => {
    const source: SchemaObject = {
      type: 'page',
      title: 'Simple Form Page',
      body: [{ type: 'form', title: '表单', body: [] }],
    }
    const snapshot = JSON.stringify(source)
    const preview = JSON.parse(JSON.stringify(source)) as SchemaObject
    annotateEditorPaths(preview)
    preparePageEditorRegions(preview, { defaultAll: true })
    injectRegionPlaceholders(
      preview,
      managerWith([node('', [
        { key: 'toolbar', label: '工具栏' },
        { key: 'aside', label: '边栏', placeholder: '边栏内容' },
        { key: 'body', label: '内容区', placeholder: '页面内容' },
      ])]),
    )

    expect(JSON.stringify(source)).toBe(snapshot)
    expect(preview.regions).toEqual(['body', 'toolbar', 'aside', 'header'])
    expect((preview.aside as SchemaObject[])).toHaveLength(1)
    expect((preview.aside as SchemaObject[])[0]).toMatchObject({ __editorPlaceholder: true, __editorPath: '', __editorRegion: 'aside' })
    expect((preview.toolbar as SchemaObject[])[0]).toMatchObject({ __editorPlaceholder: true, __editorPath: '', __editorRegion: 'toolbar' })
    expect((preview.body as SchemaObject[])[0].type).toBe('form')
    expect((preview.body as SchemaObject[])[0].__editorPath).toBe('body.0')
  })

  it('honors explicit disabled regions without injecting hidden placeholders or deleting clone body data', () => {
    const preview: SchemaObject = {
      type: 'page',
      title: '标题',
      regions: ['toolbar', 'aside', 'header'],
      body: [{ type: 'tpl', tpl: '正文内容' }],
      toolbar: [],
    }
    annotateEditorPaths(preview)
    preparePageEditorRegions(preview, { defaultAll: true })
    injectRegionPlaceholders(
      preview,
      managerWith([node('', [{ key: 'toolbar', label: '工具栏' }, { key: 'aside', label: '边栏' }, { key: 'body', label: '内容区' }])]),
    )

    expect(preview.regions).toEqual(['toolbar', 'aside', 'header'])
    expect(preview.aside).toHaveLength(1)
    expect(preview.toolbar).toHaveLength(1)
    expect(preview.body).toHaveLength(1)
    expect((preview.body as SchemaObject[])[0].tpl).toBe('正文内容')
    expect((preview.body as SchemaObject[])[0].__editorPlaceholder).toBeUndefined()
  })

  it('does not inject desktop chrome regions on mobile default preview', () => {
    const preview: SchemaObject = { type: 'page', title: '移动页', body: [] }
    preparePageEditorRegions(preview, { defaultAll: false })
    expect(preview.regions).toBeUndefined()
    expect(preview.aside).toBeUndefined()
    expect(preview.toolbar).toBeUndefined()
  })
})
