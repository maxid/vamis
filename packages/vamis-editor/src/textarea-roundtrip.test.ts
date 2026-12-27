// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 textarea A/B and B->A->B fidelity', () => {
  it('upgrades auto minRows, borderMode.none option and blur event only in B and preserves explicit 0/false/empty/onEvent across A placeholder edit', async () => {
    const initial: SchemaObject = {
      type: 'textarea',
      name: 'taOrig',
      label: '原多行标签',
      placeholder: '原占位',
      value: '正文初值',
      borderMode: 'full',
      minRows: 2,
      maxRows: 8,
      minLength: 0,
      maxLength: 50,
      trimContents: false,
      unknownTaMeta: { s: '', z: 0, b: false },
      themeCss: { unknownTaTheme: { fontSize: '13px' } },
      wrapperCustomStyle: { '.keep-ta': { lineHeight: '1.5' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-TA-CH' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'textarea',
      initial,
      filter: {
        excludeProps: ['minRows'],
        excludeEvents: ['blur'],
        excludeOptionValues: { borderMode: ['none'] },
      },
      bEventNames: ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'minRows',
      bOnlyEventName: 'blur',
      bWrite: { kind: 'input', name: 'minRows', value: '6', expectValue: 6 },
      aWrite: { kind: 'input', name: 'placeholder', value: 'A改多行占位', expectValue: 'A改多行占位' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-textarea-control')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(47)
    expect(res.aPropNames).toHaveLength(46)
    expect(res.b1StyleNames).toEqual([])
    expect(res.managerB2.schema.minLength).toBe(0)
    expect(res.managerB2.schema.trimContents).toBe(false)
    expect(res.managerB2.schema.maxLength).toBe(50)
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownTaMeta)).toEqual({ s: '', z: 0, b: false })
  }, 90000)
})
