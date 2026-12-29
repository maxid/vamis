// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { INPUT_FORMULA_RUNTIME_LOCALES } from '../../vamis/src/renderers/form/InputFormula.locale'
import '@maxid-open/vamis'

const changes: Array<{ value: unknown; sameName?: unknown; native: boolean }> = []
let preventChange = false
registerAction('b2IfCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  const key = action.nameKey ? String(action.nameKey) : 'fx'
  changes.push({ value: event.data.value, sameName: event.data[key], native: !!event.context?.nativeEvent })
  if (event.type === 'change' && preventChange) event.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  changes.length = 0
  preventChange = false
  extendLocale('en-US', { ...INPUT_FORMULA_RUNTIME_LOCALES['en-US'] })
  extendLocale('zh-CN', { ...INPUT_FORMULA_RUNTIME_LOCALES['zh-CN'] })
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function setArea(area: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, value)
  area.dispatchEvent(new Event('input', { bubbles: true }))
}

function dialogEl(): HTMLElement {
  const d = document.body.querySelector<HTMLElement>('.vamis-formula-dialog')
  expect(d, 'formula dialog open').toBeTruthy()
  return d!
}

function clickDialogButton(text: string) {
  const btn = Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('button')).find((b) => (b.textContent || '').trim() === text)
  expect(btn, `dialog button ${text}`).toBeTruthy()
  btn!.click()
}

describe('B-FormB2 input-formula runtime contract', () => {
  it('localizes FormulaEditor UI with business label priority, resolves ${} variable sources, runs formula, and honors validation/prevented/verbatim confirm', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'ifForm',
        actions: [],
        body: [
          {
            type: 'input-formula',
            name: 'fx',
            label: '公式业务标签',
            inputMode: 'button',
            variables: '${varList}',
            onEvent: { change: { actions: [{ actionType: 'b2IfCapture' }] } },
          },
          { type: 'input-formula', name: 'fxB', label: 'B', inputMode: 'button', btnLabel: '作者按钮文案', title: '作者弹窗标题' },
        ],
      },
      { data: { a: 2, b: 3, varList: [{ label: '变量甲', value: 'a' }, { label: '变量乙', value: 'b' }] } },
      { locale: 'zh-CN' } as never,
    )
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('ifForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    const buttons = () => Array.from(host.querySelectorAll<HTMLButtonElement>('.vamis-formula-picker__button'))
    expect(buttons()[0].textContent?.trim()).toBe('公式编辑')

    buttons()[0].click()
    await flush(8)
    const headersZh = Array.from(dialogEl().querySelectorAll('.vamis-input-formula-panel__header')).map((n) => n.textContent?.trim())
    expect(headersZh).toEqual(['函数', '变量'])
    expect(dialogEl().textContent).toContain('公式编辑器')
    expect(dialogEl().querySelector('.vamis-input-formula-editor__header')?.textContent).toContain('公式业务标签')
    expect(dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')).toBeTruthy()

    scoped.updateProps({ locale: 'en-US' })
    await flush(6)
    const headersEn = Array.from(dialogEl().querySelectorAll('.vamis-input-formula-panel__header')).map((n) => n.textContent?.trim())
    expect(headersEn).toEqual(['Function', 'Variable'])
    expect(dialogEl().textContent).toContain('Formula Editor')

    const varBtns = Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('.vamis-input-formula-varlist__row')).map((b) => b.textContent?.trim())
    expect(varBtns.slice(0, 2)).toEqual(['变量甲', '变量乙'])
    const funcTitles = Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__group-title')).map((b) => b.textContent?.trim())
    expect(funcTitles).toContain('数学函数')
    const funcItems = Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__item')).map((b) => b.textContent?.trim())
    expect(funcItems).toContain('IF')
    ;Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__group-title')).find((b) => b.textContent?.trim() === '数学函数')!.click()
    await flush(2)
    expect(Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('.vamis-input-formula-funclist__item')).map((b) => b.textContent?.trim())).toContain('SUM')

    clickDialogButton('Cancel')
    await flush(6)
    expect(document.body.querySelector('.vamis-formula-dialog')).toBeNull()

    buttons()[1].click()
    await flush(8)
    expect(dialogEl().textContent).toContain('作者弹窗标题')
    clickDialogButton('Cancel')
    await flush(6)
    expect(buttons()[1].textContent?.trim()).toBe('作者按钮文案')

    buttons()[0].click()
    await flush(8)
    const area = dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    const varBtn = Array.from(dialogEl().querySelectorAll<HTMLButtonElement>('.vamis-input-formula-varlist__row')).find((b) => b.textContent?.trim() === '变量甲')!
    varBtn.click()
    await flush(3)
    expect(area.value).toBe('a')

    const runSwitch = dialogEl().querySelectorAll<HTMLInputElement>('.vamis-input-formula-editor__toolbar .vamis-switch__input')[1]
    runSwitch.click()
    await flush(3)
    const contextArea = dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__run-context-input')!
    setArea(contextArea, '{"a":2,"b":3}')
    await flush(3)
    expect(dialogEl().querySelector('.vamis-input-formula-editor__run-result > div')?.textContent).toBe('2')

    changes.length = 0
    setArea(area, 'SUM(')
    await flush(2)
    clickDialogButton('Confirm')
    await flush(4)
    expect(dialogEl().querySelector('.vamis-formula-dialog__error')?.textContent).toContain('invalid data, position or reason is')
    expect(document.body.querySelector('.vamis-formula-dialog')).toBeTruthy()
    expect(changes).toHaveLength(0)
    expect(data().fx).toBeUndefined()

    preventChange = true
    setArea(area, 'a + b')
    await flush(2)
    clickDialogButton('Confirm')
    await flush(6)
    expect(changes).toHaveLength(1)
    expect(changes[0]).toEqual({ value: 'a + b', sameName: 'a + b', native: false })
    expect(data().fx).toBeUndefined()
    await vi.waitFor(() => expect(document.body.querySelector('.vamis-formula-dialog')).toBeNull(), { timeout: 2000 })
    preventChange = false

    buttons()[0].click()
    await flush(8)
    setArea(dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!, '  SUM(a, b)  ')
    await flush(2)
    clickDialogButton('Confirm')
    await vi.waitFor(() => expect(data().fx).toBe('  SUM(a, b)  '), { timeout: 2000 })
    await flush(4)
    expect(document.body.querySelector('.vamis-formula-dialog')).toBeNull()
  }, 60000)
it('honors input-group allowInput false outer guard, mixedMode wrapping, evalMode false template, validateControl locale and host preset override', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'ifModesForm',
      actions: [],
      body: [
        {
          type: 'input-formula',
          name: 'fxC',
          inputMode: 'input-group',
          allowInput: false,
          value: 'keepC',
          onEvent: { change: { actions: [{ actionType: 'b2IfCapture', nameKey: 'fxC' }] } },
        },
        {
          type: 'input-formula',
          name: 'mixF',
          mixedMode: true,
          inputMode: 'input-button',
          value: 'a + b',
          onEvent: { change: { actions: [{ actionType: 'b2IfCapture', nameKey: 'mixF' }] } },
        },
        { type: 'input-formula', name: 'tplF', evalMode: false, inputMode: 'input-group', value: 'plainPrefix' },
        { type: 'input-formula', name: 'badF', value: 'SUM(' },
      ],
    }, { data: { a: 2, b: 3 } }, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush(10)

    const form = scoped.getComponentByName('ifModesForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}

    scoped.updateProps({ locale: 'en-US' })
    await flush(6)
    const groupPicker = host.querySelector<HTMLElement>('.vamis-formula-picker.is-input-group')!
    const outerInput = groupPicker.querySelector<HTMLInputElement>('.vamis-formula-picker__input')!
    expect(outerInput.readOnly).toBe(true)

    changes.length = 0
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(outerInput, 'hacked')
    outerInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(6)
    expect(data().fxC).toBe('keepC')
    expect(changes).toHaveLength(0)

    groupPicker.querySelector<HTMLElement>('.vamis-formula-picker__toggler')!.click()
    await flush(6)
    expect(document.body.querySelector('.vamis-formula-dialog')).toBeTruthy()
    clickDialogButton('Cancel')
    await flush(6)

    const actionBtn = host.querySelector<HTMLButtonElement>('.vamis-formula-picker__action')!
    expect(actionBtn.getAttribute('aria-label')).toBe('Formula Edit')
    actionBtn.click()
    await flush(6)
    const mixArea = dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    expect(mixArea.value).toBe('"a + b"')
    setArea(mixArea, 'a + 10')
    await flush(2)
    clickDialogButton('Confirm')
    await vi.waitFor(() => expect(data().mixF).toBe('${a + 10}'), { timeout: 2000 })
    await flush(4)
    actionBtn.click()
    await flush(6)
    expect(dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!.value).toBe('a + 10')
    clickDialogButton('Cancel')
    await flush(6)

    const pickers = host.querySelectorAll<HTMLElement>('.vamis-formula-picker')
    const tplPicker = Array.from(pickers).find((p) => p.querySelector('.vamis-formula-picker__toggler') && p !== groupPicker)!
    tplPicker.querySelector<HTMLElement>('.vamis-formula-picker__toggler')!.click()
    await flush(6)
    const tplArea = dialogEl().querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    expect(tplArea.value).toBe('plainPrefix')
    setArea(tplArea, '新前缀:${b}')
    await flush(2)
    clickDialogButton('Confirm')
    await vi.waitFor(() => expect(data().tplF).toBe('新前缀:${b}'), { timeout: 2000 })
    await flush(4)

    const mixApi = (scoped.getComponentByName('mixF') || scoped.getComponentById?.('mixF')) as { validateControl?: () => unknown }
    const badApi = (scoped.getComponentByName('badF') || scoped.getComponentById?.('badF')) as { validateControl?: () => unknown }
    expect(mixApi.validateControl?.()).toBe(true)
    expect(String(badApi.validateControl?.())).toContain('invalid data, position or reason is')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(5)
    expect(String(badApi.validateControl?.())).toContain('公式值校验错误')

    extendLocale('en-US', { 'FormulaEditor.btnLabel': 'HOST_FORMULA_BTN' })
    const host2 = document.createElement('div')
    document.body.appendChild(host2)
    const scoped2 = embed(host2, { type: 'form', actions: [], body: [{ type: 'input-formula', name: 'hF', inputMode: 'button' }] }, { locale: 'en-US' }, { locale: 'en-US' } as never)
    mounts.push(scoped2)
    await flush(8)
    expect(host2.querySelector('.vamis-formula-picker__button')?.textContent?.trim()).toBe('HOST_FORMULA_BTN')
  }, 60000)
})
