// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U5 list-select real VamisEditor writeback', () => {
  it('edits itemClassName and autoCollect submitOnDBClick with undo/redo, renders itemSchema and keeps its readonly card non-stringifying', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'list-select',
            name: 'ls1',
            label: '列表标签',
            itemSchema: { type: 'tpl', tpl: '自定义:${label}', unknownInner: { a: [0, false] } },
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
    const itemSchemaBefore = JSON.parse(JSON.stringify(node().itemSchema))

    expect(el.querySelector('[data-editor-canvas] .vamis-list-select__item')?.textContent).toBe('自定义:甲')

    await setInputValue(fieldInput(el, 'itemClassName'), 'biz-item-card')
    expect(node().itemClassName).toBe('biz-item-card')
    expect(el.querySelector('[data-editor-canvas] .vamis-list-select__item')?.classList.contains('biz-item-card')).toBe(true)
    m.undo()
    await flush()
    expect(node().itemClassName).toBeUndefined()
    expect(el.querySelector('[data-editor-canvas] .vamis-list-select__item')?.classList.contains('biz-item-card')).toBe(false)

    expect(fieldItems(el, 'submitOnDBClick')).toHaveLength(1)
    await clickSwitch(el, 'submitOnDBClick')
    expect(node().submitOnDBClick).toBe(true)
    m.undo()
    await flush()
    expect(node().submitOnDBClick).toBeUndefined()

    const readonlyCards = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-contract-readonly][data-field-name="itemSchema"]')
    expect(readonlyCards).toHaveLength(1)
    const openBtn = readonlyCards[0].querySelector<HTMLButtonElement>('[data-open-node-source]')
    expect(openBtn?.getAttribute('data-source-entry')).toBe('available')
    openBtn?.click()
    await flush()
    expect(node().itemSchema).toEqual(itemSchemaBefore)
    expect(node().itemClassName).toBeUndefined()
  }, 90000)
})
