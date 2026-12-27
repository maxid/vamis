// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  flush,
  mountBl01Editor,
  setInputValue,
  switchRightTab,
  openEventMenuNamesAndLabels,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U3 radios real VamisEditor writeback and style panel', () => {
  it('writes optionType, optionClassName autoCollect and readOnly with undo/redo, and lists 4 style regions once', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'radios',
            name: 'r1',
            label: '单选标签',
            options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    await chooseSelectOption(el, 'optionType', '按钮样式')
    expect(node().optionType).toBe('button')
    expect(el.querySelector('[data-editor-canvas] .vamis-radios.is-button')).toBeTruthy()
    m.undo()
    await flush()
    expect(node().optionType).toBeUndefined()

    await setInputValue(fieldInput(el, 'optionClassName'), 'custom-opt-label')
    expect(node().optionClassName).toBe('custom-opt-label')
    const optSpan = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-radio-option span')
    expect(optSpan?.className).toContain('custom-opt-label')
    m.undo()
    await flush()
    expect(node().optionClassName).toBeUndefined()

    await clickSwitch(el, 'readOnly')
    expect(node().readOnly).toBe(true)
    expect(el.querySelector('[data-editor-canvas] .vamis-radios.is-disabled')).toBeTruthy()
    m.undo()
    await flush()
    expect(node().readOnly).toBeUndefined()

    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel [data-theme-fields], .vamis-editor-right-panel theme-base-fields, .vamis-editor-right-panel [data-name]').length).toBeGreaterThan(0)
    expect(m.getPluginStyles('radios')?.map((s) => s.className)).toEqual([
      'radiosControlClassName', 'radiosClassName', 'radiosCheckedInnerClassName', 'radiosShowClassName',
    ])
    expect(m.getStyleContractDiagnostics()).toEqual([])

    await switchRightTab(el, 'events')
    expect((await openEventMenuNamesAndLabels(el)).map((x) => x.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
  }, 90000)
})
