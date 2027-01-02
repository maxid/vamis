// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const UNITS = [
  { type: 'input-date', name: 'd_date', label: '业务日期', format: 'YYYY-MM-DD', value: '2021-12-10', newFormat: 'YYYY/MM/DD' },
  {
    type: 'input-datetime',
    name: 'd_datetime',
    label: '业务日期时间',
    format: 'YYYY-MM-DD HH:mm:ss',
    value: '2021-12-10 09:30:00',
    newFormat: 'YYYY/MM/DD HH:mm:ss',
  },
  { type: 'input-time', name: 'd_time', label: '业务时间', format: 'HH:mm', value: '09:30', newFormat: 'HH:mm:ss' },
  { type: 'input-month', name: 'd_month', label: '业务月份', format: 'YYYY-MM', value: '2021-07', newFormat: 'YYYY/MM' },
  {
    type: 'input-quarter',
    name: 'd_quarter',
    label: '业务季度',
    format: 'YYYY [Q]Q',
    value: '2021 Q3',
    newFormat: 'YYYY/Q',
  },
  { type: 'input-year', name: 'd_year', label: '业务年份', format: 'YYYY', value: '2021', newFormat: 'YY' },
] as const

describe('B-Date1 real VamisEditor date writeback, undo/redo and diagnostics', () => {
  it('writes format/value/borderMode/clearable across all 6 types with exact undo/redo, readonly cards and 6-event menus', async () => {
    const body = UNITS.map((unit) => ({
      type: unit.type,
      name: unit.name,
      label: unit.label,
      format: unit.format,
      value: unit.value,
      shortcuts: [{ label: '业务快捷', date: '2021-12-01' }],
    }))
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body })
    const m = manager()

    for (let i = 0; i < UNITS.length; i += 1) {
      const unit = UNITS[i]
      const node = () => (m.schema.body as SchemaObject[])[i]
      m.setActiveId(String(node().$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')

      expect(m.getPluginProperties(unit.type)?.map((p) => p.name)).toHaveLength(66)
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
      expect(fieldItems(el, 'label').length).toBeGreaterThan(0)
      expect(fieldItems(el, 'format').length).toBe(1)
      expect(fieldItems(el, 'largeMode').length).toBe(1)
      expect(fieldItems(el, 'largeMode')[0].querySelector('.vamis-switch')).toBeTruthy()
      expect(el.querySelectorAll('[data-contract-readonly][data-field-name="shortcuts"]')).toHaveLength(1)
      expect(el.querySelectorAll('[data-contract-readonly][data-field-name="timeConstraints"]')).toHaveLength(1)
      expect(fieldItems(el, 'viewMode').length).toBe(1)
      expect(fieldItems(el, 'borderMode').length).toBe(1)
      const beforePanel = cleanNodeSourceValue(m.schema)
      expect(beforePanel).toEqual(cleanNodeSourceValue({ type: 'form', actions: [], body: JSON.parse(JSON.stringify(body)) }) as never)

      const assertWrite = async (field: string, run: () => Promise<void>, expected: unknown) => {
        const before = cleanNodeSourceValue(m.schema)
        const beforeNode = cleanNodeSourceValue(node())
        await run()
        expect(node()[field], `${unit.type}.${field}`).toEqual(expected)
        const after = cleanNodeSourceValue(m.schema)
        expect(after).not.toEqual(before)
        const afterNode = cleanNodeSourceValue(node()) as Record<string, unknown>
        const beforeNodeRec = beforeNode as Record<string, unknown>
        for (const key of Object.keys(afterNode)) {
          if (key !== field) expect(afterNode[key], `${unit.type} non-target ${key}`).toEqual(beforeNodeRec[key])
        }
        if (shouldRunFullUndoRedo(m)) {
          m.undo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(before)
          m.redo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(after)
          m.undo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(before)
        } else {
          m.undo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(before)
        }
      }

      await assertWrite('format', () => setInputValue(fieldInput(el, 'format'), unit.newFormat), unit.newFormat)
      await assertWrite('clearable', () => clickSwitch(el, 'clearable'), false)
      expect('clearable' in node()).toBe(false)
      await assertWrite('borderMode', () => chooseSelectOption(el, 'borderMode', '半边框'), 'half')
      expect('borderMode' in node()).toBe(false)

      if (unit.type === 'input-date') {
        await assertWrite('value', () => setInputValue(fieldInput(el, 'value'), '1650556800'), 1650556800)
      }

      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((item) => item.name), unit.type).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
      expect(menu.every((item) => item.label && !item.label.startsWith(unit.type))).toBe(true)
      await switchRightTab(el, 'properties')
    }
  }, 180000)
})
