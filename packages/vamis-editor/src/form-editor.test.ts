// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

afterEach(() => {
  localStorage.clear()
})

describe('B-FormCore Form real VamisEditor panel writeback and complex fidelity', () => {
  it('writes submitText empty string, wrapWithPanel, mode, persistData pipe and rules JSON with exact undo/redo and readonly source entry', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const initialRules = [{ rule: 'age >= 18', message: '原规则' }]
    const initialMessages = { saveSuccess: '自定义保存成功' }
    const initialOnValidate = 'return values.user !== "bad";'
    const initialBody = [{ type: 'input-text', name: 'user', label: '姓名' }]
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        name: 'panelForm',
        title: '订单表单',
        reset: true,
        persistData: 'persist-key-abc',
        messages: initialMessages,
        onValidate: initialOnValidate,
        rules: initialRules,
        body: initialBody,
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect('submitText' in m.schema).toBe(false)
    expect(fieldInput(el, 'submitText').value).toBe('')
    expect('wrapWithPanel' in m.schema).toBe(false)
    expect(m.schema.persistData).toBe('persist-key-abc')

    const submitInput = fieldInput(el, 'submitText')
    await setInputValue(submitInput, '保存资料')
    expect(m.schema.submitText).toBe('保存资料')
    await setInputValue(fieldInput(el, 'submitText'), '')
    expect(m.schema.submitText).toBe('')
    expect('submitText' in m.schema).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.submitText).toBe('保存资料')
    m.undo()
    await flush()
    expect('submitText' in m.schema).toBe(false)

    const persistSwitch = fieldItems(el, 'persistData')[0].querySelector('input.vamis-switch__input') as HTMLInputElement
    expect(persistSwitch.checked).toBe(true)
    await clickSwitch(el, 'persistData')
    expect(m.schema.persistData).toBeUndefined()
    expect('persistData' in m.schema).toBe(false)
    m.undo()
    await flush()
    expect(m.schema.persistData).toBe('persist-key-abc')

    const rulesTextarea = fieldItems(el, 'rules')[0].querySelector('textarea') as HTMLTextAreaElement
    expect(rulesTextarea).toBeTruthy()
    await setTextareaValue(rulesTextarea, '[{"rule":"age >= 21","message":"必须成年"}]')
    await vi.waitFor(() => expect(m.schema.rules?.[0]?.message).toBe('必须成年'), { timeout: 3000 })
    expect(Array.isArray(m.schema.rules)).toBe(true)
    m.undo()
    await flush()
    expect(cleanNodeSourceValue(m.schema.rules)).toEqual(initialRules)

    await setTextareaValue(rulesTextarea, '[{"rule":')
    await flush(8)
    expect(cleanNodeSourceValue(m.schema.rules)).toEqual(initialRules)

    while (m.canUndo) m.undo()
    await flush()
    expect(m.canUndo).toBe(false)
    const cleanBefore = JSON.stringify(cleanNodeSourceValue(m.schema))
    const bodyCard = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="body"]')!
    expect(bodyCard).toBeTruthy()
    bodyCard.querySelector<HTMLButtonElement>('[data-open-node-source]')!.click()
    await flush(8)
    expect(el.querySelector('[data-source-panel]')).toBeTruthy()
    expect(m.canUndo).toBe(false)
    expect(JSON.stringify(cleanNodeSourceValue(m.schema))).toBe(cleanBefore)
    expect(cleanNodeSourceValue(m.schema.messages)).toEqual(initialMessages)
    expect(cleanNodeSourceValue(m.schema.onValidate)).toBe(initialOnValidate)
    expect(cleanNodeSourceValue(m.schema.body)).toEqual(initialBody)

    await switchRightTab(el, 'appearance')
    const wrapSwitch = fieldItems(el, 'wrapWithPanel')[0].querySelector('input.vamis-switch__input') as HTMLInputElement
    expect(wrapSwitch.checked).toBe(true)
    expect('wrapWithPanel' in m.schema).toBe(false)
    const canvasForm = () => el.querySelector<HTMLElement>('[data-editor-canvas] form.vamis-form, [data-editor-canvas] .vamis-form')!

    await clickSwitch(el, 'wrapWithPanel')
    expect(m.schema.wrapWithPanel).toBe(false)
    expect(canvasForm().querySelector('.vamis-form-panel')).toBeNull()
    m.undo()
    await flush()
    expect('wrapWithPanel' in m.schema).toBe(false)
    expect(canvasForm().querySelector('.vamis-form-panel')).toBeTruthy()
    m.redo()
    await flush()
    expect(m.schema.wrapWithPanel).toBe(false)
    m.undo()
    await flush()

    await chooseSelectOption(el, 'mode', '行内行列')
    expect(m.schema.mode).toBe('row')
    expect(canvasForm().classList.contains('vamis-form--row')).toBe(true)
    expect(canvasForm().querySelector('.vamis-form-row')).toBeTruthy()
    m.undo()
    await flush()
    expect('mode' in m.schema).toBe(false)
    expect(canvasForm().classList.contains('vamis-form--row')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.mode).toBe('row')
    m.undo()
    await flush()

    vamisEnv.locale = 'en-US'
    await flush(10)
    expect(el.textContent).toContain('Wrap with Panel')
    expect(JSON.stringify(cleanNodeSourceValue(m.schema))).toBe(cleanBefore)
  }, 60000)
})
