// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const TABLE_EVENTS = [
  'selectedChange', 'columnSort', 'columnSearch', 'columnFilter', 'columnToggled', 'orderChange',
  'rowClick', 'rowDbClick', 'rowMouseEnter', 'rowMouseLeave', 'quickEdit', 'quickEditSubmit',
  'click', 'mouseenter', 'mouseleave',
]
const TABLE2_EVENTS = [
  'selectedChange', 'columnSort', 'columnSearch', 'columnFilter', 'columnToggled', 'orderChange',
  'rowClick', 'rowDbClick', 'rowMouseEnter', 'rowMouseLeave', 'quickEdit', 'quickSaveSubmitted',
  'click', 'mouseenter', 'mouseleave',
]
const TABLE_VIEW_EVENTS = ['click', 'mouseenter', 'mouseleave']

describe('B-TABLE A/B and B->A->B fidelity', () => {
  it('table upgrades popOverContainerSelector and quickEditSubmit only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'table',
      id: 'table-roundtrip-1',
      title: '旧表格',
      source: '${items}',
      columns: [{ name: 'id', label: 'ID' }],
      popOverContainerSelector: '#old-container',
      showIndex: true,
      unknownTable: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownTableEnum: 'legacy-table-value',
      themeCss: { unknownTableTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customTableEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'table',
      initial,
      filter: { excludeProps: ['popOverContainerSelector'], excludeEvents: ['quickEditSubmit'] },
      bEventNames: TABLE_EVENTS,
      bOnlyPropName: 'popOverContainerSelector',
      bOnlyEventName: 'quickEditSubmit',
      bWrite: { kind: 'input', name: 'popOverContainerSelector', value: '#next-container', expectValue: '#next-container' },
      aWrite: { kind: 'input', name: 'title', value: 'A 表格', expectValue: 'A 表格' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-table-wrap')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(56)
    expect(res.aPropNames).not.toContain('popOverContainerSelector')
    expect(res.aEvents).not.toContain('quickEditSubmit')
    expect(res.b1Events).toEqual(TABLE_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('table').status).toBe('found')
  }, 120000)

  it('table2 upgrades showBadge and quickSaveSubmitted only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'table2',
      id: 'table2-roundtrip-1',
      title: '旧表格2',
      source: '${items}',
      columns: [{ name: 'id', label: 'ID' }],
      showBadge: false,
      showHeader: false,
      unknownTable2: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownTable2Enum: 'legacy-table2-value',
      themeCss: { unknownTable2Theme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table2': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customTable2Event: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE2' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'table2',
      initial,
      filter: { excludeProps: ['showBadge'], excludeEvents: ['quickSaveSubmitted'] },
      bEventNames: TABLE2_EVENTS,
      bOnlyPropName: 'showBadge',
      bOnlyEventName: 'quickSaveSubmitted',
      bWrite: { kind: 'switch', name: 'showBadge', expectValue: true },
      aWrite: { kind: 'input', name: 'name', value: 'aTable2', expectValue: 'aTable2' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-table2')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(43)
    expect(res.aPropNames).not.toContain('showBadge')
    expect(res.aEvents).not.toContain('quickSaveSubmitted')
    expect(res.b1Events).toEqual(TABLE2_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('table2').status).toBe('found')
  }, 120000)

  it('table-view upgrades borderColor and mouseleave only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'table-view',
      id: 'table-view-roundtrip-1',
      caption: '旧标题',
      width: '100%',
      border: true,
      borderColor: '#cccccc',
      cols: [{ span: 1 }],
      trs: [{ tds: [{ body: { type: 'tpl', tpl: '旧单元格' } }] }],
      unknownTableView: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownTableViewEnum: 'legacy-table-view-value',
      themeCss: { unknownTableViewTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table-view': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customTableViewEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE-VIEW' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'table-view',
      initial,
      filter: { excludeProps: ['borderColor'], excludeEvents: ['mouseleave'] },
      bEventNames: TABLE_VIEW_EVENTS,
      bOnlyPropName: 'borderColor',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'borderColor', value: '#111111', expectValue: '#111111' },
      aWrite: { kind: 'input', name: 'caption', value: 'A 标题', expectValue: 'A 标题' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] table[data-slot="table-view"]')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(8)
    expect(res.aPropNames).not.toContain('borderColor')
    expect(res.aEvents).not.toContain('mouseleave')
    expect(res.b1Events).toEqual(TABLE_VIEW_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('table-view').status).toBe('found')
  }, 120000)
})
