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
  {
    type: 'input-date-range',
    name: 'r_date',
    label: '业务日期范围',
    format: 'YYYY-MM-DD',
    value: '2021-12-01,2021-12-10',
    newFormat: 'YYYY/MM/DD',
  },
  {
    type: 'input-datetime-range',
    name: 'r_datetime',
    label: '业务日期时间范围',
    format: 'YYYY-MM-DD HH:mm',
    value: '2021-12-11 09:30,2021-12-12 10:30',
    newFormat: 'YYYY/MM/DD HH:mm',
  },
  {
    type: 'input-month-range',
    name: 'r_month',
    label: '业务月份范围',
    format: 'YYYY-MM',
    value: '2021-03,2021-06',
    newFormat: 'YYYY/MM',
  },
  {
    type: 'input-quarter-range',
    name: 'r_quarter',
    label: '业务季度范围',
    format: 'YYYY-MM',
    value: '2021-03,2021-06',
    newFormat: 'YYYY/MM',
  },
  {
    type: 'input-time-range',
    name: 'r_time',
    label: '业务时间范围',
    format: 'HH:mm',
    value: '09:30,10:30',
    newFormat: 'HH:mm:ss',
  },
  {
    type: 'input-year-range',
    name: 'r_year',
    label: '业务年份范围',
    format: 'YYYY',
    value: '2021,2022',
    newFormat: 'YY',
  },
] as const

describe('B-Date2 real VamisEditor range writeback, undo/redo and diagnostics', () => {
  it('writes format/clearable/viewMode/joinValues/delimiter/animation across all 6 types with exact undo/redo and readonly cards', async () => {
    const body = UNITS.map((unit) => ({
      type: unit.type,
      name: unit.name,
      label: unit.label,
      format: unit.format,
      value: unit.value,
      shortcuts: [{ label: '业务快捷', startDate: '2021-12-01', endDate: '2021-12-05' }],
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
      expect(fieldItems(el, 'value').length).toBe(1)
      expect(fieldItems(el, 'resetValue').length).toBe(1)
      expect(fieldItems(el, 'viewMode').length).toBe(1)
      expect(fieldItems(el, 'isEndDate').length).toBe(0)
      expect(fieldItems(el, 'placeholder').length).toBe(0)
      expect(fieldItems(el, 'dateFormat').length).toBe(0)
      expect(fieldItems(el, 'animation')[0].querySelector('.vamis-switch')).toBeTruthy()
      expect(fieldItems(el, 'mobileUI')[0].querySelector('.vamis-switch')).toBeTruthy()
      for (const readonly of ['shortcuts', 'ranges', 'transform', 'disabledDate', 'timeConstraints']) {
        expect(
          el.querySelectorAll(`[data-contract-readonly][data-field-name="${readonly}"]`),
          `${unit.type} readonly ${readonly}`,
        ).toHaveLength(1)
      }
      const beforePanel = cleanNodeSourceValue(m.schema)
      expect(beforePanel).toEqual(
        cleanNodeSourceValue({ type: 'form', actions: [], body: JSON.parse(JSON.stringify(body)) }) as never,
      )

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
      await assertWrite('viewMode', () => chooseSelectOption(el, 'viewMode', '月份'), 'months')
      expect('viewMode' in node()).toBe(false)
      await assertWrite('joinValues', () => clickSwitch(el, 'joinValues'), false)
      expect('joinValues' in node()).toBe(false)
      await assertWrite('delimiter', () => setInputValue(fieldInput(el, 'delimiter'), '~'), '~')
      await assertWrite('animation', () => clickSwitch(el, 'animation'), false)
      expect('animation' in node()).toBe(false)

      if (unit.type === 'input-date-range') {
        await assertWrite(
          'value',
          () => setInputValue(fieldInput(el, 'value'), '["2021-12-02","2021-12-12"]'),
          ['2021-12-02', '2021-12-12'],
        )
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
  }, 240000)
})
