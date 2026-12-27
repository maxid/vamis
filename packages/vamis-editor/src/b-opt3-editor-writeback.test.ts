// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt3 real VamisEditor field writeback, undo/redo and zero diagnostics', () => {
  it('writes inputs, autoCollect switches, sentinel 0 and selects across all 4 transfer contracts with exact undo/redo', async () => {
    const body = [
      { type: 'transfer', name: 'tr', label: '业务标签T', options: [{ label: '甲', value: 'a' }] },
      { type: 'transfer-picker', name: 'tp', label: '业务标签P', options: [{ label: '甲', value: 'a' }] },
      { type: 'tabs-transfer', name: 'tt', label: '业务标签S', options: [{ label: '甲', value: 'a' }] },
      { type: 'tabs-transfer-picker', name: 'ttp', label: '业务标签TP', options: [{ label: '甲', value: 'a' }] },
    ]
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body })
    const m = manager()

    async function assertWriteUndoRedo(index: number, field: string, run: () => Promise<void>, expected: unknown) {
      const node = () => (m.schema.body as SchemaObject[])[index]
      const before = cleanNodeSourceValue(m.schema)
      await run()
      expect(node()[field]).toEqual(expected)
      const after = cleanNodeSourceValue(m.schema)
      expect(after).not.toEqual(before)
      m.undo()
      await flush(6)
      expect(cleanNodeSourceValue(m.schema)).toEqual(before)
      m.redo()
      await flush(6)
      expect(cleanNodeSourceValue(m.schema)).toEqual(after)
      expect(cleanNodeSourceValue(node()[field])).toEqual(expected)
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
    }

    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush(6)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(0, 'selectTitle', () => setInputValue(fieldInput(el, 'selectTitle'), '待选业务'), '待选业务')
    await assertWriteUndoRedo(0, 'showArrow', () => clickSwitch(el, 'showArrow'), true)
    await assertWriteUndoRedo(0, 'leftDefaultValue', () => setInputValue(fieldInput(el, 'leftDefaultValue'), '0'), 0)

    m.setActiveId(String((m.schema.body as SchemaObject[])[1].$$id || ''))
    await flush(6)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(1, 'pickerSize', () => chooseSelectOption(el, 'pickerSize', '大 lg'), 'lg')
    await assertWriteUndoRedo(1, 'readOnly', () => clickSwitch(el, 'readOnly'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[2].$$id || ''))
    await flush(6)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(2, 'resultTitle', () => setInputValue(fieldInput(el, 'resultTitle'), '已选业务'), '已选业务')
    await assertWriteUndoRedo(2, 'onlyChildren', () => clickSwitch(el, 'onlyChildren'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[3].$$id || ''))
    await flush(6)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(3, 'maxTagCount', () => setInputValue(fieldNumberInput(el, 'maxTagCount'), '2'), 2)
    await assertWriteUndoRedo(3, 'borderMode', () => chooseSelectOption(el, 'borderMode', '半边框'), 'half')
  }, 120000)
})
