// @vitest-environment happy-dom
import { reactive } from 'vue'
import { resolveEditorEvents } from './event-actions'
import { describe, expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import {
  chooseSelectOption,
  clickSwitch,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormCore group real VamisEditor behavior', () => {
  it('writes direction and gap through real selects to canvas group classes with exact undo/redo and locale switch stability', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const initialBody = [{ type: 'input-text', name: 'a', label: '字段甲' }]
    const { el, manager } = await mountBl01Editor(
      {
        type: 'group',
        label: '业务组标题',
        direction: 'vertical',
        gap: 'xs',
        body: initialBody,
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'GRP-CLICK|${event.context.nativeEvent.type}' }] },
          bizKeep: { actions: [{ actionType: 'toast', msg: 'KEEP' }] },
        },
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    const groupEl = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-group')!
    expect(groupEl().classList.contains('vamis-form-group--ver')).toBe(true)

    await chooseSelectOption(el, 'direction', '横向排列')
    expect(m.schema.direction).toBe('horizontal')
    expect(groupEl().classList.contains('vamis-form-group--hor')).toBe(true)
    expect(groupEl().classList.contains('vamis-form-group--xs')).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.direction).toBe('vertical')
    expect(groupEl().classList.contains('vamis-form-group--ver')).toBe(true)
    m.redo()
    await flush()
    expect(m.schema.direction).toBe('horizontal')

    await chooseSelectOption(el, 'gap', '常规')
    expect(m.schema.gap).toBe('normal')
    expect(groupEl().classList.contains('vamis-form-group--normal')).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.gap).toBe('xs')

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((item) => item.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const beforeClick = JSON.stringify(m.schema)
    const node = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => c[1] === 'GRP-CLICK|click')).toHaveLength(1))
    await flush(5)
    expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('GRP-CLICK|'))).toHaveLength(1)

    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Direction')
    expect(el.textContent).toContain('Child form items')
    expect(fieldItems(el, 'direction')).toHaveLength(1)
    expect(JSON.stringify(m.schema)).toBe(beforeClick)
    vamisEnv.locale = 'zh-CN'
    await flush(8)
    expect(el.textContent).toContain('排列方向')
  }, 45000)
  it('preserves label:false wrapper, unknown enums and numeric labelWidth pipeOut while host events and [] take priority', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'group',
        label: false,
        direction: 'brand-legacy-dir',
        gap: 'legacy-gap',
        labelWidth: 120,
        body: [{ type: 'input-text', name: 'x', label: '子项' }],
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect(m.schema.label).toBe(false)
    expect(el.querySelector('[data-editor-canvas] .vamis-form-item')).toBeTruthy()
    const outerItem = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node > .vamis-form-item')!
    expect(outerItem).toBeTruthy()
    expect(outerItem.querySelector(':scope > .vamis-form-item__label')).toBeNull()
    expect(fieldItems(el, 'direction')).toHaveLength(1)
    expect(m.schema.direction).toBe('brand-legacy-dir')
    expect(m.schema.gap).toBe('legacy-gap')

    const widthInput = fieldItems(el, 'labelWidth')[0].querySelector('input') as HTMLInputElement
    expect(widthInput.value).toBe('120')
    await setInputValue(widthInput, '150')
    expect(m.schema.labelWidth).toBe(150)
    expect(typeof m.schema.labelWidth).toBe('number')
    m.undo()
    await flush()
    expect(m.schema.labelWidth).toBe(120)

    expect(m.schema.label).toBe(false)
    expect(m.schema.direction).toBe('brand-legacy-dir')
    expect('mode' in m.schema).toBe(false)

    expect(resolveEditorEvents({ type: 'group', getHostEvents: () => [] }).events).toEqual([])
    m.pluginEvents.group = [{ eventName: 'hostOnly', eventLabel: '宿主事件' }]
    expect(m.getPluginEvents('group')?.map((e) => e.eventName)).toEqual(['hostOnly'])
    m.pluginEvents.group = []
    expect(m.getPluginEvents('group')).toEqual([])
  }, 45000)
})
