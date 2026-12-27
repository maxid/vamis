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

describe('B-Opt2 real VamisEditor field writeback, undo/redo and zero diagnostics', () => {
  it('writes explicit refs, autoCollect switch, select, number and sentinel JSON refs into schema with exact undo/redo', async () => {
    const body = [
      { type: 'picker', name: 'pk', label: 'P', options: [{ label: '甲', value: 'a' }] },
      { type: 'input-city', name: 'ic', label: 'C' },
      { type: 'input-tree', name: 'it', label: 'T', options: [{ label: '甲', value: 'a' }] },
      { type: 'tree-select', name: 'ts', label: 'S', options: [{ label: '甲', value: 'a' }] },
      { type: 'nested-select', name: 'ns', label: 'N', options: [{ label: '甲', value: 'a' }] },
      { type: 'chained-select', name: 'cs', label: 'H', options: [{ label: '甲', value: 'a' }] },
      { type: 'location-picker', name: 'lp', label: 'L' },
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

    for (let i = 0; i < body.length; i++) {
      m.setActiveId(String((m.schema.body as SchemaObject[])[i].$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')
    }

    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(0, 'modalTitle', () => setInputValue(fieldInput(el, 'modalTitle'), '选择英雄'), '选择英雄')
    await assertWriteUndoRedo(0, 'itemClearable', () => clickSwitch(el, 'itemClearable'), false)
    await assertWriteUndoRedo(0, 'modalMode', () => chooseSelectOption(el, 'modalMode', '抽屉'), 'drawer')

    m.setActiveId(String((m.schema.body as SchemaObject[])[1].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(1, 'delimiter', () => setInputValue(fieldInput(el, 'delimiter'), ';'), ';')
    await assertWriteUndoRedo(1, 'allowStreet', () => clickSwitch(el, 'allowStreet'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[2].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(2, 'rootLabel', () => setInputValue(fieldInput(el, 'rootLabel'), '根目录'), '根目录')
    await assertWriteUndoRedo(2, 'onlyLeaf', () => clickSwitch(el, 'onlyLeaf'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[3].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(3, 'maxTagCount', () => setInputValue(fieldNumberInput(el, 'maxTagCount'), '3'), 3)
    await assertWriteUndoRedo(3, 'clearable', () => clickSwitch(el, 'clearable'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[4].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(4, 'checkAllLabel', () => setInputValue(fieldInput(el, 'checkAllLabel'), '全部勾选'), '全部勾选')
    await assertWriteUndoRedo(4, 'onlyLeaf', () => clickSwitch(el, 'onlyLeaf'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[5].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(5, 'searchPlaceholder', () => setInputValue(fieldInput(el, 'searchPlaceholder'), '搜索城市'), '搜索城市')
    await assertWriteUndoRedo(5, 'searchable', () => clickSwitch(el, 'searchable'), true)

    m.setActiveId(String((m.schema.body as SchemaObject[])[6].$$id || ''))
    await flush(5)
    await switchRightTab(el, 'properties')
    await assertWriteUndoRedo(6, 'getLocationPlaceholder', () => setInputValue(fieldInput(el, 'getLocationPlaceholder'), '点击定位'), '点击定位')
    await assertWriteUndoRedo(6, 'value', () => setInputValue(fieldInput(el, 'value'), '{"address":"北京","lng":116}'), { address: '北京', lng: 116 })
  }, 120000)
})
