// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const UNITS = [
  { canonical: 'input-date', prefix: 'InputDate' },
  { canonical: 'input-month', prefix: 'InputMonth' },
  { canonical: 'input-quarter', prefix: 'InputQuarter' },
  { canonical: 'input-year', prefix: 'InputYear' },
] as const

describe('B-Date1 A/B and B->A->B fidelity for four date canonicals', () => {
  for (const unit of UNITS) {
    it(`${unit.canonical} upgrades largeMode, borderMode.half and mouseenter only in B and preserves unknown schema through A roundtrip`, async () => {
      const initial: SchemaObject = {
        type: unit.canonical,
        name: `d_${unit.canonical.replace('-', '_')}`,
        label: '原业务日期',
        format: 'YYYY-MM-DD',
        value: '2021-12-10',
        borderMode: 'half',
        closeOnSelect: false,
        unknownDate: { zero: 0, empty: '', flag: false, nil: null },
        themeCss: { unknownDateTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-date': { padding: '2px' } },
        onEvent: {
          mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
          customDateEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-DATE' }] },
        },
      }
      const res = await runBf01Roundtrip({
        canonical: unit.canonical,
        initial,
        filter: {
          excludeProps: ['largeMode'],
          excludeEvents: ['mouseenter'],
          excludeOptionValues: { borderMode: ['half'] },
        },
        bEventNames: ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'],
        bOnlyPropName: 'largeMode',
        bOnlyEventName: 'mouseenter',
        bWrite: { kind: 'switch', name: 'largeMode', expectValue: true },
        aWrite: { kind: 'input', name: 'format', value: 'YYYY/MM/DD', expectValue: 'YYYY/MM/DD' },
        eventTarget: (el) =>
          el.querySelector('[data-editor-canvas] [data-slot="input-date"]')?.closest('.vamis-node') as Element,
      })
      expect(res.fullPropNames).toHaveLength(66)
      expect(res.aPropNames).toHaveLength(65)
      expect(res.aPropNames).not.toContain('largeMode')
      expect(res.b1StyleNames).toEqual([])
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      expect(b2.largeMode).toBeUndefined()
      expect(b2.format).toBe('YYYY/MM/DD')
      expect(b2.value).toBe('2021-12-10')
      expect(b2.borderMode).toBe('half')
      expect(b2.closeOnSelect).toBe(false)
      expect(b2.unknownDate).toEqual(initial.unknownDate)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 120000)
  }
})
