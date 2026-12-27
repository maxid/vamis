// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Row {
  type: string
  data: Record<string, unknown>
  context: Record<string, unknown>
}

let preventFlag = false
const rows: Row[] = []
registerAction('bFormB1TaCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, data: { ...event.data }, context: { ...event.context } })
  if (preventFlag) event.preventDefault()
})

afterAll(() => unregisterAction('bFormB1TaCapture'))
const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  rows.length = 0
  preventFlag = false
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function typeNative(el: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-FormB1 textarea runtime events, validation, clear/undoStack and doAction', () => {
  it('emits change with nativeEvent on typing, rolls back DOM on prevented, trims before blur and validates minLength via Form rules', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'taForm',
      actions: [],
      body: [
        {
          type: 'textarea',
          name: 't1',
          value: '初始',
          trimContents: true,
          onEvent: {
            change: { actions: [{ actionType: 'bFormB1TaCapture' }] },
            focus: { actions: [{ actionType: 'bFormB1TaCapture' }] },
            blur: { actions: [{ actionType: 'bFormB1TaCapture' }] },
          },
        },
        { type: 'textarea', name: 't2', value: 'abc', minRows: 4, maxRows: 6, maxLength: 8, minLength: 5, showCounter: true },
      ],
    })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('taForm') as {
      getData?: () => Record<string, unknown>
      validate?: () => boolean
      getErrors?: () => Record<string, string>
      setValue?: (n: string, v: unknown) => void
    }
    const tas = host.querySelectorAll<HTMLTextAreaElement>('textarea')
    const ta1 = tas[0]
    const ta2 = tas[1]

    typeNative(ta1, '新输入')
    await flush()
    let changes = rows.filter((r) => r.type === 'change')
    expect(changes.length).toBe(1)
    expect(changes[0].data.value).toBe('新输入')
    expect(changes[0].data.t1).toBe('新输入')
    expect((changes[0].context.nativeEvent as { type?: string } | undefined)?.type).toBe('input')
    await vi.waitFor(() => expect(form.getData!().t1).toBe('新输入'), { timeout: 2000 })

    preventFlag = true
    typeNative(ta1, '被拦截输入')
    await flush()
    preventFlag = false
    changes = rows.filter((r) => r.type === 'change')
    expect(changes.length).toBe(2)
    await vi.waitFor(() => expect(ta1.value).toBe('新输入'))
    expect(form.getData!().t1).toBe('新输入')

    rows.length = 0
    ta1.dispatchEvent(new FocusEvent('focus'))
    await flush()
    expect(rows.filter((r) => r.type === 'focus')).toHaveLength(1)
    expect(rows[0].data.value).toBe('新输入')
    expect((rows[0].context.nativeEvent as { type?: string } | undefined)?.type).toBe('focus')

    typeNative(ta1, '  首尾  ')
    await flush()
    rows.length = 0
    ta1.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(rows.filter((r) => r.type === 'blur')).toHaveLength(1)
    await vi.waitFor(() => expect(form.getData!().t1).toBe('首尾'))
    const blurRow = rows.find((r) => r.type === 'blur')!
    expect(blurRow.data.value).toBe('首尾')

    expect(ta2.getAttribute('maxlength')).toBe('8')
    expect(ta2.getAttribute('rows')).toBe('4')
    expect(ta2.getAttribute('minlength')).toBeNull()
    expect(host.querySelector('.vamis-textarea-control__counter')?.textContent).toBe('3/8')
    expect(form.validate!()).toBe(false)
    expect(form.getErrors!().t2).toBeTruthy()
    form.setValue!('t2', 'abcdefgh')
    await flush()
    expect(form.validate!()).toBe(true)
  })

  it('clear button writes resetValue with non-native change and undoStack restore/prevent semantics; doAction clear/setValue/reset/focus behave per source', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'taActForm',
      actions: [],
      body: [
        {
          type: 'textarea',
          id: 'taApi',
          name: 'ta',
          value: '原始内容',
          clearable: true,
          resetValue: '清后默认',
          showCounter: true,
          onEvent: { change: { actions: [{ actionType: 'bFormB1TaCapture' }] } },
        },
      ],
    })
    mounts.push(handle)
    await flush()
    rows.length = 0

    const form = handle.getComponentByName('taActForm') as { getData?: () => Record<string, unknown> }
    const ta = host.querySelector<HTMLTextAreaElement>('textarea')!

    host.querySelector<HTMLButtonElement>('.vamis-textarea-control__clear')!.click()
    await flush()
    expect(form.getData!().ta).toBe('清后默认')
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(1)
    expect(Object.keys(rows[0].context)).toEqual([])

    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().ta).toBe('原始内容')
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(2)

    host.querySelector<HTMLButtonElement>('.vamis-textarea-control__clear')!.click()
    await flush()
    expect(form.getData!().ta).toBe('清后默认')
    preventFlag = true
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))
    await flush()
    preventFlag = false
    expect(form.getData!().ta).toBe('清后默认')
    const beforeExtraUndo = rows.length
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))
    await flush()
    expect(rows.length).toBe(beforeExtraUndo)

    const api = (handle.getComponentById('taApi') || handle.getComponentByName('ta')) as unknown as { doAction: (a: Record<string, unknown>) => Promise<void> }
    const changeCountBeforeDo = rows.filter((r) => r.type === 'change').length
    await api.doAction({ actionType: 'clear' })
    await flush()
    expect(form.getData!().ta).toBe('')
    await api.doAction({ actionType: 'setValue', args: { value: '动作值' } })
    await flush()
    expect(form.getData!().ta).toBe('动作值')
    await api.doAction({ actionType: 'reset' })
    await flush()
    expect(form.getData!().ta).toBe('原始内容')
    await api.doAction({ actionType: 'focus' })
    await flush()
    expect(document.activeElement).toBe(ta)
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(changeCountBeforeDo)
  })
})

import { createApp, defineComponent, h, type App } from 'vue'
import { createPinia } from 'pinia'
import { extendLocale, makeTranslator, removeLocaleData } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { TEXTAREA_LOCALES } from '../../vamis/src/renderers/form/Textarea.locale'
import { INPUT_TEXT_EVENT_LOCALES } from '../../vamis/src/renderers/InputText.locale'

describe('B-FormB1 textarea clear aria-label single-source runtime i18n', () => {
  it('localizes clear aria-label with InputText.runtime.clear single key, tracks locale switch and respects host extendLocale/translate without translating placeholder', async () => {
    expect(TEXTAREA_LOCALES['zh-CN']['InputText.runtime.clear']).toBe(INPUT_TEXT_EVENT_LOCALES['zh-CN']['InputText.runtime.clear'])
    expect(TEXTAREA_LOCALES['en-US']['InputText.runtime.clear']).toBe(INPUT_TEXT_EVENT_LOCALES['en-US']['InputText.runtime.clear'])

    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(
      host,
      {
        type: 'form',
        actions: [],
        body: [
          { type: 'textarea', name: 'ta1', value: '文本一', clearable: true },
          { type: 'textarea', name: 'ta2', value: '文本二', clearable: true, placeholder: '业务占位勿译' },
        ],
      },
      { locale: 'zh-CN' },
    )
    mounts.push(handle)
    await flush()

    const labels = () => Array.from(host.querySelectorAll<HTMLButtonElement>('.vamis-textarea-control__clear')).map((b) => b.getAttribute('aria-label'))
    const placeholders = () => Array.from(host.querySelectorAll<HTMLTextAreaElement>('textarea')).map((t) => t.placeholder)
    expect(labels()).toEqual(['清除', '清除'])

    handle.updateProps({ locale: 'en-US' })
    await flush()
    expect(labels()).toEqual(['Clear', 'Clear'])
    expect(placeholders()[1]).toBe('业务占位勿译')

    extendLocale('en-US', { 'InputText.runtime.clear': 'HOST_PRESET_CLEAR_ARIA' })
    const hostB = document.createElement('div')
    document.body.appendChild(hostB)
    const mB = embed(
      hostB,
      {
        type: 'form',
        actions: [],
        body: [
          { type: 'textarea', name: 'tb', value: 'b', clearable: true },
          { type: 'input-text', name: 'ib', value: 'i', clearable: true },
        ],
      },
      { locale: 'en-US' },
    )
    mounts.push(mB)
    await flush()
    const tbClear = hostB.querySelector('.vamis-textarea-control__clear')?.getAttribute('aria-label')
    const ibClear = hostB.querySelector('.vamis-text-control button')?.getAttribute('aria-label') || hostB.querySelector('.vamis-select__clear')?.getAttribute('aria-label')
    expect(tbClear).toBe('HOST_PRESET_CLEAR_ARIA')
    expect(ibClear).toBe('HOST_PRESET_CLEAR_ARIA')

    removeLocaleData('en-US', 'InputText.runtime.clear')
    extendLocale('en-US', { 'InputText.runtime.clear': INPUT_TEXT_EVENT_LOCALES['en-US']['InputText.runtime.clear'] })

    const hostC = document.createElement('div')
    document.body.appendChild(hostC)
    let appC: App | undefined
    const customTranslate = (key: string, data?: Record<string, unknown>) =>
      key === 'InputText.runtime.clear' ? 'HOST_TRANSLATE_CLEAR' : makeTranslator('zh-CN')(key, data)
    appC = createApp(defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema: { type: 'form', actions: [], body: [{ type: 'textarea', name: 'tc', value: 'c', clearable: true }] } as never,
            locale: 'zh-CN',
            translate: customTranslate,
          })
      },
    }))
    appC.use(createPinia())
    appC.mount(hostC)
    mounts.push({ unmount: () => { appC?.unmount(); hostC.remove() } } as unknown as ReturnType<typeof embed>)
    await flush()
    expect(hostC.querySelector('.vamis-textarea-control__clear')?.getAttribute('aria-label')).toBe('HOST_TRANSLATE_CLEAR')
  })
})
