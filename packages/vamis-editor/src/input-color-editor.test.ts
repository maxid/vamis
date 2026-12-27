// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  singleFieldItem,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 input-color real VamisEditor writeback', () => {
  it('writes format, allowCustomColor, value and placeholder through real panel controls with canvas updates, undo/redo, readonly card and locale switch', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const initial: SchemaObject = {
      type: 'form',
      name: 'colorEditorForm',
      body: [
        {
          type: 'input-color',
          name: 'color',
          label: '业务颜色标签',
          value: '#112233',
          format: 'hex',
          allowCustomColor: true,
          presetColors: ['#112233', { color: '#445566', title: '自定义业务色' }],
          onEvent: { click: { actions: [{ actionType: 'toast', msg: 'keep-click' }] }, bizKeep: { actions: [] } },
        },
      ],
    }
    const { el, manager } = await mountBl01Editor(initial, { vamisEnv })
    const m = manager()
    const childId = String((m.schema.body as SchemaObject[])[0].$$id || '')
    m.setActiveId(childId)
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const canvasInput = () => el.querySelector<HTMLInputElement>('[data-editor-canvas] .vamis-color-picker__input')!
    expect(m.canUndo).toBe(false)
    expect(canvasInput().readOnly).toBe(false)

    await chooseSelectOption(el, 'format', 'RGBA')
    expect(pSchema().format).toBe('rgba')
    expect(fieldItems(el, 'format')).toHaveLength(1)
    m.undo()
    await flush()
    expect(pSchema().format).toBe('hex')
    m.redo()
    await flush()
    expect(pSchema().format).toBe('rgba')

    await clickSwitch(el, 'allowCustomColor')
    expect(pSchema().allowCustomColor).toBe(false)
    await flush(5)
    expect(canvasInput().readOnly).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().allowCustomColor).toBe(true)
    expect(canvasInput().readOnly).toBe(false)

    await setInputValue(singleFieldItem(el, 'value').querySelector('input')!, '#00ff00')
    expect(pSchema().value).toBe('#00ff00')
    m.undo()
    await flush()
    expect(pSchema().value).toBe('#112233')

    expect(el.querySelector('[data-contract-readonly][data-field-name="presetColors"]')).toBeTruthy()
    expect(el.querySelector('[data-contract-readonly][data-field-name="presetColors"] [data-source-entry="available"]')).toBeTruthy()

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const beforeLocale = cleanNodeSourceValue(m.schema)
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Color format')
    expect(fieldItems(el, 'format')).toHaveLength(1)
    expect(cleanNodeSourceValue(m.schema)).toEqual(beforeLocale)
    expect(cleanNodeSourceValue(pSchema().presetColors)).toEqual(['#112233', { color: '#445566', title: '自定义业务色' }])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
