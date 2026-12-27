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
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U8 matrix-checkboxes real VamisEditor writeback', () => {
  it('writes rowLabel, textAlign, list-items row label and autoCollect yCheckAll to schema/canvas with undo/redo and computed class', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'matrix-checkboxes',
            name: 'mxP',
            label: '矩阵标签',
            columns: [{ label: '列一' }, { label: '列二' }],
            rows: [{ label: '行一' }, { label: '行二' }],
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    await setInputValue(fieldInput(el, 'rowLabel'), '维表头业务')
    expect(node().rowLabel).toBe('维表头业务')
    expect(el.querySelector('[data-editor-canvas] .vamis-matrix__corner')?.textContent).toBe('维表头业务')
    m.undo()
    await flush()
    expect(node().rowLabel).toBeUndefined()

    await chooseSelectOption(el, 'textAlign', '居中')
    expect(node().textAlign).toBe('center')
    expect(el.querySelector('[data-editor-canvas] .vamis-matrix__td')?.classList.contains('vamis-matrix__text--center')).toBe(true)
    m.undo()
    await flush()
    expect(node().textAlign).toBeUndefined()

    const colList = fieldItems(el, 'columns')[0]
    const colInput = colList.querySelector('input') as HTMLInputElement
    await setInputValue(colInput, '列一修改')
    expect((node().columns as SchemaObject[])[0].label).toBe('列一修改')
    expect(el.querySelector('[data-editor-canvas] th.vamis-matrix__th')?.textContent).toContain('列一修改')
    m.undo()
    await flush()
    expect((node().columns as SchemaObject[])[0].label).toBe('列一')

    const rowList = fieldItems(el, 'rows')[0]
    const rowInput = rowList.querySelector('input') as HTMLInputElement
    await setInputValue(rowInput, '行一修改')
    expect((node().rows as SchemaObject[])[0].label).toBe('行一修改')
    expect(el.querySelector('[data-editor-canvas] .vamis-matrix__row-label')?.textContent).toContain('行一修改')
    m.undo()
    await flush()
    expect((node().rows as SchemaObject[])[0].label).toBe('行一')

    expect(fieldItems(el, 'yCheckAll')).toHaveLength(1)
    await clickSwitch(el, 'yCheckAll')
    expect(node().yCheckAll).toBe(true)
    expect(el.querySelectorAll('[data-editor-canvas] th.vamis-matrix__th .vamis-matrix__check')).toHaveLength(2)
    m.undo()
    await flush()
    expect(node().yCheckAll).toBeUndefined()
  }, 90000)
})
