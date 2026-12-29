// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-formula A/B and B->A->B fidelity', () => {
  it('upgrades title, level.dark option and mouseleave only in B and preserves false flags, nested variables/functions and literal strings', async () => {
    const lookup = getComponentContract('input-formula')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('title')

    const variables = [{ label: '业务变量', value: 'a', children: [{ label: '子变量', value: 'sub.a' }] }]
    const functions = [{ label: '自定义组', children: [{ label: 'F1', name: 'CUSTOM_F1' }] }, 'STR_FN']
    const initial: SchemaObject = {
      type: 'input-formula',
      name: 'ifOrig',
      label: '原公式标签',
      value: 'SUM(a, b)',
      title: '原标题文案',
      inputMode: 'input-button',
      level: 'dark',
      allowInput: false,
      evalMode: false,
      variables,
      functions,
      unknownIf: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownIfTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-if': { fontSize: '12px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-IF-CH' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-formula',
      initial,
      filter: {
        excludeProps: ['title'],
        excludeEvents: ['mouseleave'],
        excludeOptionValues: { level: ['dark'] },
      },
      bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'title',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'title', value: 'B改弹窗标题', expectValue: 'B改弹窗标题' },
      aWrite: { kind: 'input', name: 'btnLabel', value: 'A公式按钮文案', expectValue: 'A公式按钮文案' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-formula-picker')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(53)
    expect(res.aPropNames).toHaveLength(52)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.title).toBe('原标题文案')
    expect(b2.btnLabel).toBe('A公式按钮文案')
    expect(b2.value).toBe('SUM(a, b)')
    expect(b2.level).toBe('dark')
    expect(b2.allowInput).toBe(false)
    expect(b2.evalMode).toBe(false)
    expect(b2.variables).toEqual(variables)
    expect(b2.functions).toEqual(functions)
    expect(b2.unknownIf).toEqual(initial.unknownIf)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
