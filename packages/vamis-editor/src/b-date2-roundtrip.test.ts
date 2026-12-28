// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const UNITS = [
  { canonical: 'input-date-range', format: 'YYYY-MM-DD', value: '2021-12-01,2021-12-10', newFormat: 'YYYY/MM/DD' },
  { canonical: 'input-month-range', format: 'YYYY-MM', value: '2021-03,2021-06', newFormat: 'YYYY/MM' },
  { canonical: 'input-quarter-range', format: 'YYYY-MM', value: '2021-03,2021-06', newFormat: 'YYYY/MM' },
  { canonical: 'input-time-range', format: 'HH:mm', value: '09:30,10:30', newFormat: 'HH:mm:ss' },
  { canonical: 'input-year-range', format: 'YYYY', value: '2021,2022', newFormat: 'YY' },
] as const

describe('B-Date2 A/B and B->A->B fidelity for five range canonicals', () => {
  for (const unit of UNITS) {
    it(`${unit.canonical} upgrades mobileUI and viewMode.time only in B and preserves unknown schema through A roundtrip`, async () => {
      const initial: SchemaObject = {
        type: unit.canonical,
        name: `r_${unit.canonical.replace(/-/g, '_')}`,
        label: '原业务范围',
        format: unit.format,
        value: unit.value,
        unknownRange: { zero: 0, empty: '', flag: false, nil: null },
        themeCss: { unknownRangeTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-range': { padding: '2px' } },
        onEvent: {
          mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
          customRangeEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-RANGE' }] },
        },
      }
      const res = await runBf01Roundtrip({
        canonical: unit.canonical,
        initial,
        filter: {
          excludeProps: ['mobileUI'],
          excludeEvents: ['mouseenter'],
          excludeOptionValues: { viewMode: ['time'] },
        },
        bEventNames: ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'],
        bOnlyPropName: 'mobileUI',
        bOnlyEventName: 'mouseenter',
        bWrite: { kind: 'switch', name: 'mobileUI', expectValue: true },
        aWrite: { kind: 'input', name: 'format', value: unit.newFormat, expectValue: unit.newFormat },
        eventTarget: (el) =>
          el.querySelector('[data-editor-canvas] [data-slot="input-date-range"]')?.closest('.vamis-node') as Element,
      })
      expect(res.fullPropNames).toHaveLength(66)
      expect(res.aPropNames).toHaveLength(65)
      expect(res.aPropNames).not.toContain('mobileUI')
      expect(res.b1StyleNames).toEqual([])
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      expect(b2.mobileUI).toBeUndefined()
      expect(b2.format).toBe(unit.newFormat)
      expect(b2.value).toBe(unit.value)
      expect(b2.unknownRange).toEqual(initial.unknownRange)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 120000)
  }
})
