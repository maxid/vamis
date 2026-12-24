import { describe, expect, it } from 'vitest'
import { unionRects } from './region-highlight'
import { EditorManager } from './manager'

describe('unionRects', () => {
  it('computes the smallest bounding rect for multiple rects and rounds to integers', () => {
    expect(
      unionRects([
        { left: 10, top: 20, width: 30, height: 40 },
        { left: 25.2, top: 60.1, width: 40.2, height: 20 },
      ]),
    ).toEqual({ left: 10, top: 20, width: 55, height: 60 })
  })

  it('ignores zero or negative width/height entries', () => {
    expect(
      unionRects([
        { left: 100, top: 100, width: 0, height: 50 },
        { left: 200, top: 200, width: 50, height: 0 },
        { left: -50, top: -50, width: -20, height: 30 },
        { left: 10, top: 12, width: 20, height: 30 },
      ]),
    ).toEqual({ left: 10, top: 12, width: 20, height: 30 })
  })

  it('returns null for empty array or all invalid rects', () => {
    expect(unionRects([])).toBeNull()
    expect(
      unionRects([
        { left: 5, top: 5, width: 0, height: 0 },
        { left: 1, top: 2, width: 0, height: 10 },
      ]),
    ).toBeNull()
  })

  it('preserves negative left/top without clamping', () => {
    expect(
      unionRects([
        { left: -40, top: -20, width: 30, height: 25 },
        { left: 10, top: 10, width: 10, height: 10 },
      ]),
    ).toEqual({ left: -40, top: -20, width: 60, height: 40 })
  })
})

describe('manager.emptyRegion', () => {
  it('clears the region array and restores it on undo', () => {
    const manager = new EditorManager(
      { autoFocus: false },
      {
        type: 'page',
        body: [{ type: 'form', title: 'F', body: [{ type: 'input-text' }] }],
      },
    )
    const formNode = manager.getNodeByPath('body.0')
    expect(formNode).toBeTruthy()

    manager.emptyRegion(formNode!.id, 'body')
    const cleared = (manager.schema.body as Array<Record<string, unknown>>)[0]
    expect(cleared.body).toEqual([])
    expect(cleared.title).toBe('F')

    manager.undo()
    const restored = (manager.schema.body as Array<Record<string, unknown>>)[0]
    expect((restored.body as unknown[]).length).toBe(1)
    manager.dispose()
  })
})
