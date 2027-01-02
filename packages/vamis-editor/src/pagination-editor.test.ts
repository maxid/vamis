// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { PAGINATION_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import {
  chooseSelectOption,
  clickSwitch,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

import { shouldRunFullUndoRedo } from './test-undo-sampler'
vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 pagination real editor writeback, complex arrays and disabled semantics', () => {
  it('migrates layout/perPageAvailable readonly arrays and disabled switch, writes mode/perPage to real canvas with undo/redo and locks change when disabled', async () => {
    expect(PAGINATION_PROPERTIES.map((p) => p.name)).toEqual(
      expect.arrayContaining(['layout', 'perPageAvailable', 'disabled']),
    )
    expect(PAGINATION_PROPERTIES.find((p) => p.name === 'layout')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(PAGINATION_PROPERTIES.find((p) => p.name === 'perPageAvailable')).toMatchObject({ valueType: 'array', edit: 'custom' })
    const disabledProp = PAGINATION_PROPERTIES.find((p) => p.name === 'disabled')!
    expect(disabledProp).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(disabledProp.defaultValue).toBeUndefined()

    const notify = vi.fn()
    const layout = ['pager', 'total']
    const perPageAvailable = [10, 20, 50]
    const { el, manager } = await mountBl01Editor(
      {
        type: 'pagination',
        mode: 'normal',
        size: 'md',
        perPage: 10,
        total: 100,
        layout,
        perPageAvailable,
        showPerPage: true,
        disabled: false,
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'PG-DISABLED-CHANGE' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify }) },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    const box = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination]')!
    expect(box().getAttribute('data-mode')).toBe('normal')
    expect(box().textContent).toContain('共 100 条')

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="layout"]')).toHaveLength(1)
    expect(fieldItems(el, 'layout')).toHaveLength(0)
    const layoutDoc = await openReadonlySourceAndParseYaml(el, 'layout')
    expect(layoutDoc.layout).toEqual(layout)
    expect(Array.isArray(layoutDoc.layout)).toBe(true)
    const ppDoc = await openReadonlySourceAndParseYaml(el, 'perPageAvailable')
    expect(ppDoc.perPageAvailable).toEqual(perPageAvailable)
    expect(m.canUndo).toBe(false)

    await chooseSelectOption(el, 'mode', '简约分页')
    expect(m.schema.mode).toBe('simple')
    expect(box().getAttribute('data-mode')).toBe('simple')
    expect(box().querySelector('li[data-pager="simple"]')).toBeTruthy()
    if (shouldRunFullUndoRedo(m)) {
      m.undo()
      await flush()
      expect(m.schema.mode).toBe('normal')
      expect(box().getAttribute('data-mode')).toBe('normal')
      m.redo()
      await flush()
      expect(m.schema.mode).toBe('simple')
      m.undo()
      await flush()
      expect(m.schema.mode).toBe('normal')
    } else {
      m.undo()
      await flush()
      expect(m.schema.mode).toBe('normal')
    }

    await setInputValue(fieldNumberInput(el, 'perPage'), '20')
    expect(m.schema.perPage).toBe(20)
    expect(typeof m.schema.perPage).toBe('number')
    expect(box().querySelectorAll('li[data-pager="page"]')).toHaveLength(5)
    await setInputValue(fieldNumberInput(el, 'perPage'), '0')
    expect(m.schema.perPage).toBe(0)
    expect(box().querySelectorAll('li[data-pager="page"]')).toHaveLength(1)
    m.undo()
    await flush()
    expect(m.schema.perPage).toBe(20)

    const disabledSw = () => fieldItems(el, 'disabled')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(fieldItems(el, 'disabled')).toHaveLength(1)
    expect(disabledSw().checked).toBe(false)
    await clickSwitch(el, 'disabled')
    expect(m.schema.disabled).toBe(true)
    expect(box().classList.contains('disabled')).toBe(true)

    const nextLi = box().querySelector<HTMLElement>('li[data-pager="next"]')!
    nextLi.click()
    await flush(6)
    expect(notify.mock.calls.map((c) => String(c[1]))).not.toContain('PG-DISABLED-CHANGE')

    await clickSwitch(el, 'disabled')
    expect(m.schema.disabled).toBe(false)
    nextLi.click()
    await vi.waitFor(() => expect(notify.mock.calls.map((c) => String(c[1])).filter((x) => x === 'PG-DISABLED-CHANGE')).toHaveLength(1), { timeout: 5000 })

    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
  }, 30000)
})
