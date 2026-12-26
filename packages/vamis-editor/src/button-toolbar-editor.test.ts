// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { cleanNodeSourceValue } from './node-source'
import '@maxid-open/vamis'
import {
  clickSwitch,
  fieldInput,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 button-toolbar real editor behavior', () => {
  it('reuses G4 FormItem label/description/required controls with real shell DOM, undo/redo, once host click and locale switch', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const buttons = [{ type: 'button', label: '批量按钮' }, { type: 'button-group', buttons: [{ type: 'button', label: '子组按钮' }] }]
    const remark = { content: '业务备注', placement: 'top' }
    const { el, manager } = await mountBl01Editor(
      {
        type: 'button-toolbar',
        label: '初始操作条',
        onEvent: { click: { actions: [{ actionType: 'toast', msg: 'BT-CLICK|${event.context.nativeEvent.type}' }] } },
        description: '初始描述',
        labelRemark: remark,
        buttons,
        unknownKeep: ['keep', 0, false],
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.schema.labelWidth).toBeUndefined()
    expect(m.canUndo).toBe(false)
    const formItem = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item')!

    await setInputValue(fieldInput(el, 'label'), '改写工具条标题')
    expect(m.schema.label).toBe('改写工具条标题')
    expect(formItem().querySelector('.vamis-form-item__label')?.textContent).toContain('改写工具条标题')
    m.undo()
    await flush()
    expect(m.schema.label).toBe('初始操作条')
    m.redo()
    await flush()
    expect(m.schema.label).toBe('改写工具条标题')

    await setInputValue(fieldInput(el, 'description'), '改写说明文案')
    expect(m.schema.description).toBe('改写说明文案')
    expect(cleanNodeSourceValue(m.schema.labelRemark)).toEqual(remark)
    m.undo()
    await flush()
    expect(m.schema.description).toBe('初始描述')

    expect(formItem().querySelector('.vamis-form-item__star')).toBeNull()
    await clickSwitch(el, 'required')
    expect(m.schema.required).toBe(true)
    expect(formItem().querySelector('.vamis-form-item__star')).toBeTruthy()
    m.undo()
    await flush()
    expect('required' in m.schema).toBe(false)
    expect(formItem().querySelector('.vamis-form-item__star')).toBeNull()

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((item) => item.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-button-toolbar]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('BT-CLICK|')).length).toBe(1), { timeout: 5000 })
    await flush(5)
    expect(notify.mock.calls.filter((c) => c[1] === 'BT-CLICK|click')).toHaveLength(1)

    const schemaBeforeLocale = cleanNodeSourceValue(m.schema)
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Buttons')
    expect(el.textContent).toContain('Validation')
    expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBeforeLocale)
    vamisEnv.locale = 'zh-CN'
    await flush(8)
    expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBeforeLocale)
    expect((cleanNodeSourceValue(m.schema) as Record<string, unknown>).buttons).toEqual(buttons)
    expect(m.schema.unknownKeep).toEqual(['keep', 0, false])

    const falseLabel = await mountBl01Editor({ type: 'button-toolbar', label: false, buttons })
    const m2 = falseLabel.manager()
    await setInputValue(fieldInput(falseLabel.el, 'description'), '仅改描述')
    expect(m2.schema.description).toBe('仅改描述')
    expect(m2.schema.label).toBe(false)
  }, 45000)
})
