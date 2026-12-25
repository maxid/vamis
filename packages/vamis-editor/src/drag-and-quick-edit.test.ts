import { describe, expect, it } from 'vitest'
import { EditorManager } from './manager'
import {
  EDITOR_LEFT_RAIL_ITEMS,
  TPL_WRAPPER_FORMAT_OPTIONS,
  buildDropRegionRows,
  computeQuickEditPopoverPosition,
  computeSiblingInsertion,
  computeToolbarPlacement,
  isTplRichContentMode,
  tplWrapperFormatModel,
  tplWrapperFormatValue,
} from './interactions'

describe('left rail and toolbar placement contracts', () => {
  it('defines exact four rail entries in order', () => {
    expect(EDITOR_LEFT_RAIL_ITEMS.map((item) => item.key)).toEqual(['components', 'globals', 'outline', 'source'])
    expect(EDITOR_LEFT_RAIL_ITEMS.map((item) => item.tooltip)).toEqual(['组件', '全局变量', '大纲', '代码'])
    expect(EDITOR_LEFT_RAIL_ITEMS.map((item) => item.icon)).toEqual(['editor-renderer', 'global-var', 'editor-outline', 'editor-code'])
  })

  it('overlaps toolbar bottom with selection top by 2px and flips below near viewport top', () => {
    const bounds = { left: 0, top: 100, right: 1000, bottom: 800 }
    const top = computeToolbarPlacement({
      rect: { left: 200, top: 300, right: 320, bottom: 360 },
      toolbar: { width: 188, height: 24 },
      bounds,
    })
    expect(top.placement).toBe('top')
    expect(300 - (top.top + 24)).toBe(-2)
    expect(top.left).toBe(200)

    const flipped = computeToolbarPlacement({
      rect: { left: 200, top: 112, right: 320, bottom: 150 },
      toolbar: { width: 188, height: 24 },
      bounds,
    })
    expect(flipped.placement).toBe('bottom')
    expect(flipped.top).toBe(150)
  })
})

describe('tpl quick edit format helpers and position', () => {
  it('maps wrapperComponent values without persisting rich-text or empty sentinel', () => {
    expect(TPL_WRAPPER_FORMAT_OPTIONS).toHaveLength(9)
    expect(tplWrapperFormatModel(undefined)).toBe('rich-text')
    expect(tplWrapperFormatValue('rich-text')).toBeUndefined()
    expect(tplWrapperFormatModel('')).toBe('plain-text')
    expect(tplWrapperFormatValue('plain-text')).toBe('')
    expect(tplWrapperFormatModel('p')).toBe('p')
    expect(tplWrapperFormatValue('p')).toBe('p')
    expect(tplWrapperFormatModel('h1')).toBe('h1')
    expect(tplWrapperFormatValue('h1')).toBe('h1')
    expect(isTplRichContentMode(undefined)).toBe(true)
    expect(isTplRichContentMode('p')).toBe(false)
    expect(isTplRichContentMode('')).toBe(false)
  })

  it('positions popover below anchor with 4px offset and flips when insufficient space below', () => {
    const below = computeQuickEditPopoverPosition({
      anchor: { left: 100, top: 200, right: 400, bottom: 240 },
      popover: { width: 445, height: 300 },
      viewport: { width: 1600, height: 1000 },
    })
    expect(below).toEqual({ left: 100, top: 244, placement: 'bottom' })

    const above = computeQuickEditPopoverPosition({
      anchor: { left: 100, top: 700, right: 400, bottom: 740 },
      popover: { width: 445, height: 300 },
      viewport: { width: 1600, height: 1000 },
    })
    expect(above.placement).toBe('top')
    expect(above.top + 300).toBe(696)
  })
})

describe('drag sibling insertion and outline drop rows', () => {
  const rects = [
    { id: 'a', path: 'body.0', rect: { left: 50, top: 100, width: 600, height: 40 } },
    { id: 'b', path: 'body.1', rect: { left: 50, top: 160, width: 600, height: 40 } },
  ]

  it('computes exact before/after beforeId and indicator line rect', () => {
    const beforeFirst = computeSiblingInsertion(rects, { x: 200, y: 105 }, { left: 40, top: 90, width: 620, height: 120 })
    expect(beforeFirst.beforeId).toBe('a')
    expect(beforeFirst.indicatorRect.top).toBeCloseTo(98.5)
    expect(beforeFirst.indicatorRect.width).toBe(600)

    const between = computeSiblingInsertion(rects, { x: 200, y: 148 }, { left: 40, top: 90, width: 620, height: 120 })
    expect(between.beforeId).toBe('b')
    expect(between.indicatorRect.top).toBeCloseTo(158.5)

    const append = computeSiblingInsertion(rects, { x: 200, y: 195 }, { left: 40, top: 90, width: 620, height: 120 })
    expect(append.beforeId).toBeUndefined()
    expect(append.afterId).toBe('b')
    expect(append.indicatorRect.top).toBeCloseTo(198.5)
  })

  it('generates Amis style drop region labels and skips dragged source', () => {
    const page = new EditorManager({ disableBultinPlugin: true, autoFocus: false }, {
      type: 'page',
      body: [{ type: 'container', body: [] }],
    }).getNodeByPath('')!

    page.info = {
      name: '页面',
      regions: [
        { key: 'body', label: '内容区' },
        { key: 'aside', label: '边栏' },
        { key: 'toolbar', label: '工具栏' },
      ],
    } as never
    page.children[0].info = {
      name: '容器',
      regions: [{ key: 'body', label: '内容区' }],
    } as never

    const rows = buildDropRegionRows(page)
    expect(rows.slice(0, 3).map((row) => row.label)).toEqual(['(页面)内容区', '(页面)边栏', '(页面)工具栏'])
    expect(rows.slice(0, 3).map((row) => row.region)).toEqual(['body', 'aside', 'toolbar'])
    const childRow = rows.find((row) => row.nodeId === page.children[0].id)!
    expect(childRow.label).toBe('容器')

    const filtered = buildDropRegionRows(page, { excludePath: page.children[0].path })
    expect(filtered.some((row) => row.nodeId === page.children[0].id)).toBe(false)
  })
})

describe('manager.move exact beforeId in same container', () => {
  it('moves forward and backward before beforeId and keeps activeId on moved node', () => {
    const mk = () => new EditorManager({ disableBultinPlugin: true, autoFocus: false }, {
      type: 'form',
      body: [
        { type: 'input-text', name: 'first' },
        { type: 'input-text', name: 'second' },
        { type: 'input-text', name: 'third' },
      ],
    })
    const names = (m: EditorManager) => (m.value.body as Array<{ name: string }>).map((n) => n.name)

    const m1 = mk()
    const firstId = m1.getNodeByPath('body.0')!.id
    m1.move(m1.getNodeByPath('')!.id, 'body', firstId, m1.getNodeByPath('body.2')!.id)
    expect(names(m1)).toEqual(['second', 'first', 'third'])
    expect(m1.state.activeId).toBe(firstId)

    const m2 = mk()
    const thirdId = m2.getNodeByPath('body.2')!.id
    m2.move(m2.getNodeByPath('')!.id, 'body', thirdId, m2.getNodeByPath('body.0')!.id)
    expect(names(m2)).toEqual(['third', 'first', 'second'])
  })
})
