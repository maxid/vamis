import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { applyActivePageRegionPlaceholders, ensurePreviewNodeIds } from './preview'

describe('ensurePreviewNodeIds', () => {
  it('assigns deterministic ids on the clone without touching existing ids or placeholders', () => {
    const root: SchemaObject = {
      type: 'page',
      body: [
        { type: 'panel', themeCss: { bodyControlClassName: { background: '#fef3c7' } }, body: [{ type: 'tabs', tabs: [{ title: 'A', body: [{ type: 'container' }] }] }] },
        { type: 'panel', id: 'u:custom', title: '已有 id' },
        { type: 'tpl', tpl: '占位', __editorPlaceholder: true },
      ],
    }
    const clone = JSON.parse(JSON.stringify(root)) as SchemaObject
    ensurePreviewNodeIds(clone)
    const body = clone.body as SchemaObject[]
    expect(clone.id).toBe('u:ve-root')
    expect(body[0].id).toBe('u:ve-body-0')
    expect(((body[0].body as SchemaObject[])[0].tabs as SchemaObject[])[0]).not.toHaveProperty('id')
    expect((((body[0].body as SchemaObject[])[0].tabs as SchemaObject[])[0].body as SchemaObject[])[0].id).toBe('u:ve-body-0-body-0-tabs-0-body-0')
    expect(body[1].id).toBe('u:custom')
    expect(body[2]).not.toHaveProperty('id')
    expect(root).not.toHaveProperty('id')
    expect((root.body as SchemaObject[])[0]).not.toHaveProperty('id')

    const clone2 = JSON.parse(JSON.stringify(root)) as SchemaObject
    ensurePreviewNodeIds(clone2)
    expect((clone2.body as SchemaObject[])[0].id).toBe(body[0].id)
  })

  it('keeps injected page placeholders marked __editorPlaceholder and without business id on active clone only', () => {
    const root: SchemaObject = { type: 'page', body: [] }
    applyActivePageRegionPlaceholders(root, { activePath: null })
    expect(root.aside).toBeUndefined()
    applyActivePageRegionPlaceholders(root, { activePath: '' })
    ensurePreviewNodeIds(root)
    expect((root.aside as SchemaObject[])[0]).toMatchObject({ __editorPlaceholder: true, __editorPath: '' })
    expect((root.aside as SchemaObject[])[0]).not.toHaveProperty('id')
    expect(root).not.toHaveProperty('regions')
  })
})
