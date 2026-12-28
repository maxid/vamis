// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const CRUD_EVENTS = [
  'selectedChange', 'columnToggled', 'rowClick', 'quickSaveSucc', 'quickSaveFail', 'quickSaveItemSucc',
  'quickSaveItemFail', 'click', 'mouseenter', 'mouseleave',
]

describe('B-CRUD A/B and B->A->B fidelity', () => {
  it('crud upgrades enlargeWithGallary, mode cards option and selectedChange/mouseleave only in B while keeping unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'crud',
      id: 'crud-roundtrip-1',
      title: '旧CRUD',
      columns: [{ name: 'id', label: 'ID' }],
      source: '${items}',
      mode: 'table',
      selectable: true,
      enlargeWithGallary: false,
      filter: { title: '旧过滤', body: [] },
      bulkActions: [{ type: 'button', label: '旧批量' }],
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customCrudEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-CRUD' }] },
      },
      unknownCrud: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownCrudEnum: 'legacy-crud-value',
      themeCss: { unknownCrudTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-crud': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'crud',
      initial,
      filter: {
        excludeProps: ['enlargeWithGallary'],
        excludeEvents: ['selectedChange', 'mouseleave'],
        excludeOptionValues: { mode: ['cards'] },
      },
      bEventNames: CRUD_EVENTS,
      bOnlyPropName: 'enlargeWithGallary',
      bOnlyEventName: 'selectedChange',
      bWrite: { kind: 'switch', name: 'enlargeWithGallary', expectValue: true },
      aWrite: { kind: 'input', name: 'title', value: 'A 标题', expectValue: 'A 标题' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-crud')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(56)
    expect(res.aPropNames).not.toContain('enlargeWithGallary')
    expect(res.aEvents).not.toContain('selectedChange')
    expect(res.aEvents).not.toContain('mouseleave')
    expect(res.b1Events).toEqual(CRUD_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).unknownCrud).toEqual(initial.unknownCrud)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).unknownCrudEnum).toBe('legacy-crud-value')
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).filter).toEqual(initial.filter)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).bulkActions).toEqual(initial.bulkActions)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).themeCss).toEqual(initial.themeCss)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).wrapperCustomStyle).toEqual(
      initial.wrapperCustomStyle,
    )
    const mode = res.managerB2.getPluginProperties('crud')?.find((prop) => prop.name === 'mode')
    expect(mode?.options?.map((option) => option.value)).toEqual(['table', 'cards', 'list'])
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('crud').status).toBe('found')
  }, 120000)
})
