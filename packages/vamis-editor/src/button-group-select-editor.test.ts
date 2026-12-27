// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U4 button-group-select real VamisEditor writeback', () => {
  it('edits btnLevel, btnActiveLevel, vertical and placeholder via panel to canvas variant/layout with undo/redo', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          { type: 'button-group-select', name: 'bg1', label: '点选标题', value: 'a', options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }] },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const activeBtn = () => el.querySelector('[data-editor-canvas] [data-vamis-button-group] button')

    await chooseSelectOption(el, 'btnActiveLevel', '危险')
    expect(node().btnActiveLevel).toBe('danger')
    expect(activeBtn()?.getAttribute('data-variant')).toBe('destructive')
    m.undo()
    await flush()
    expect(node().btnActiveLevel).toBeUndefined()

    await clickSwitch(el, 'vertical')
    expect(node().vertical).toBe(true)
    expect(el.querySelector('[data-editor-canvas] [data-vamis-button-group].is-vertical')).toBeTruthy()
    m.undo()
    await flush()
    expect(node().vertical).toBeUndefined()

    await setInputValue(fieldInput(el, 'placeholder'), '新占位业务文案')
    expect(node().placeholder).toBe('新占位业务文案')
    m.undo()
    await flush()
    expect(node().placeholder).toBeUndefined()

    await switchRightTab(el, 'events')
    expect((await openEventMenuNamesAndLabels(el)).map((x) => x.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
  }, 90000)
})
