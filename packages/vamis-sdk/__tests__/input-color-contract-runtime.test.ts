import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, reactive, type App } from 'vue'
import { extendLocale, makeTranslator, removeLocaleData } from '@maxid-open/vamis-core'
import { createPinia } from 'pinia'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  removeLocaleData('en-US', ['InputColor.runtime.placeholder', 'InputText.runtime.clear'])
  extendLocale('en-US', { 'InputText.runtime.clear': 'Clear', 'InputColor.runtime.placeholder': 'Select color' })
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function toastCount(notify: ReturnType<typeof vi.fn>, prefix: string): number {
  return notify.mock.calls.filter((c) => String(c[1] ?? c[0] ?? '').startsWith(prefix)).length
}

describe('B-FormB1 input-color runtime desktop/mobile and event boundaries', () => {
  it('applies custom presets, format rgba, resetValue clear without proprietary change and dispatches host mouse events once', async () => {
    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'colorForm',
        actions: [],
        body: [
          {
            type: 'input-color',
            name: 'color',
            label: 'Business color label',
            value: '#abcdef',
            format: 'rgba',
            resetValue: 'rgba(0, 0, 0, 1)',
            presetColors: ['#112233', { color: '#445566', title: 'Business preset title' }],
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'IC-CHANGE' }] },
              focus: { actions: [{ actionType: 'toast', msg: 'IC-FOCUS' }] },
              blur: { actions: [{ actionType: 'toast', msg: 'IC-BLUR' }] },
              click: { actions: [{ actionType: 'toast', msg: 'IC-CLICK' }] },
              mouseenter: { actions: [{ actionType: 'toast', msg: 'IC-ENTER|${event.context.nativeEvent.type}' }] },
              mouseleave: { actions: [{ actionType: 'toast', msg: 'IC-LEAVE|${event.context.nativeEvent.type}' }] },
            },
          },
        ],
      },
      undefined,
      { notify } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('colorForm') as { getData?: () => Record<string, unknown> }
    expect(form.getData!().color).toBe('#abcdef')
    const input = host.querySelector<HTMLInputElement>('.vamis-color-picker__input')!
    expect(input.value).toBe('#abcdef')
    expect(input.readOnly).toBe(false)

    host.querySelector<HTMLButtonElement>('.vamis-color-picker__preview')!.click()
    await flush()
    const presets = document.querySelectorAll<HTMLElement>('.vamis-color-presets__item')
    expect(presets.length).toBe(2)
    expect(presets[1]?.getAttribute('title')).toBe('Business preset title')
    expect(toastCount(notify, 'IC-CLICK')).toBe(1)

    presets[0]!.click()
    await flush()
    expect(form.getData!().color).toBe('rgba(17, 34, 51, 1)')

    const clearBtn = host.querySelector<HTMLButtonElement>('.vamis-select__clear')!
    expect(clearBtn).toBeTruthy()
    clearBtn.click()
    await flush()
    expect(form.getData!().color).toBe('rgba(0, 0, 0, 1)')
    expect(toastCount(notify, 'IC-CLICK')).toBe(1)

    input.dispatchEvent(new FocusEvent('focus'))
    input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(toastCount(notify, 'IC-CHANGE')).toBe(0)
    expect(toastCount(notify, 'IC-FOCUS')).toBe(0)
    expect(toastCount(notify, 'IC-BLUR')).toBe(0)

    const wrapper = input.closest<HTMLElement>('.vamis-node')!
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.waitFor(() => expect(toastCount(notify, 'IC-ENTER|')).toBe(1))
    expect(toastCount(notify, 'IC-LEAVE|')).toBe(1)
    expect(notify.mock.calls.some((c) => String(c[1] ?? c[0]).includes('IC-ENTER|mouseenter'))).toBe(true)
    expect(notify.mock.calls.some((c) => String(c[1] ?? c[0]).includes('IC-LEAVE|mouseleave'))).toBe(true)
  })
})

describe('B-FormB1 input-color mobile popup boundaries', () => {
  it('teleports mobile popup to popOverContainerSelector, buffers until confirm, discards on cancel and localizes popup buttons', async () => {
    const customMount = document.createElement('div')
    customMount.id = 'ic-mobile-container'
    document.body.appendChild(customMount)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'mobileColorForm',
      actions: [],
      body: [
        {
          type: 'input-color',
          name: 'color',
          mobileUI: true,
          popOverContainerSelector: '#ic-mobile-container',
          presetColors: ['#111111', '#222222'],
          value: '#333333',
        },
      ],
    })
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('mobileColorForm') as { getData?: () => Record<string, unknown> }
    const input = host.querySelector<HTMLInputElement>('.vamis-color-picker__input')!
    expect(input.readOnly).toBe(true)
    input.click()
    await flush()

    expect(customMount.querySelector('.vamis-popup')).toBeTruthy()
    expect(customMount.querySelector('.vamis-color-picker-popup')).toBeTruthy()
    expect(customMount.querySelector<HTMLButtonElement>('.vamis-popup__cancel')?.textContent?.trim()).toBe('取消')
    expect(customMount.querySelector<HTMLButtonElement>('.vamis-popup__ok')?.textContent?.trim()).toBe('确认')

    customMount.querySelectorAll<HTMLElement>('.vamis-color-presets__item')[0]!.click()
    await flush()
    expect(form.getData!().color).toBe('#333333')
    customMount.querySelector<HTMLButtonElement>('.vamis-popup__ok')!.click()
    await vi.waitFor(() => expect(customMount.querySelector('.vamis-popup')).toBeNull(), { timeout: 1500 })
    expect(form.getData!().color).toBe('#111111')

    input.click()
    await vi.waitFor(() => expect(customMount.querySelector('.vamis-popup')).toBeTruthy())
    await flush()
    customMount.querySelectorAll<HTMLElement>('.vamis-color-presets__item')[1]!.click()
    await flush()
    expect(form.getData!().color).toBe('#111111')
    customMount.querySelector<HTMLButtonElement>('.vamis-popup__cancel')!.click()
    await vi.waitFor(() => expect(customMount.querySelector('.vamis-popup')).toBeNull(), { timeout: 1500 })
    expect(form.getData!().color).toBe('#111111')

    input.click()
    await vi.waitFor(() => expect(customMount.querySelector('.vamis-popup')).toBeTruthy())
    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(customMount.querySelector<HTMLButtonElement>('.vamis-popup__cancel')?.textContent?.trim()).toBe('Cancel')
    expect(customMount.querySelector<HTMLButtonElement>('.vamis-popup__ok')?.textContent?.trim()).toBe('Confirm')
  })
})

describe('B-FormB1 input-color runtime fixed text i18n', () => {
  it('localizes default placeholder and clear aria-label across locale switch and preserves author placeholder with host overrides', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        actions: [],
        body: [
          { type: 'input-color', name: 'c1', value: '#112233' },
          { type: 'input-color', name: 'c2', placeholder: '业务占位勿译', value: '#445566' },
        ],
      },
      { locale: 'zh-CN' },
    )
    mounts.push(scoped)
    await flush()

    const inputs = () => host.querySelectorAll<HTMLInputElement>('.vamis-color-picker__input')
    const clearBtns = () => host.querySelectorAll<HTMLButtonElement>('.vamis-select__clear')
    expect(inputs()[0]?.placeholder).toBe('请选择颜色')
    expect(clearBtns()[0]?.getAttribute('aria-label')).toBe('清除')
    expect(inputs()[1]?.placeholder).toBe('业务占位勿译')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(inputs()[0]?.placeholder).toBe('Select color')
    expect(clearBtns()[0]?.getAttribute('aria-label')).toBe('Clear')
    expect(inputs()[1]?.placeholder).toBe('业务占位勿译')

    extendLocale('en-US', { 'InputColor.runtime.placeholder': 'HOST_PRESET_COLOR', 'InputText.runtime.clear': 'HOST_PRESET_CLEAR' })
    const hostB = document.createElement('div')
    document.body.appendChild(hostB)
    const mB = embed(hostB, { type: 'form', actions: [], body: [{ type: 'input-color', name: 'cb', value: '#112233' }] }, { locale: 'en-US' })
    mounts.push(mB)
    await flush()
    const inputB = () => hostB.querySelector<HTMLInputElement>('.vamis-color-picker__input')
    expect(inputB()?.placeholder).toBe('HOST_PRESET_COLOR')
    expect(hostB.querySelector('.vamis-select__clear')?.getAttribute('aria-label')).toBe('HOST_PRESET_CLEAR')

    const hostC = document.createElement('div')
    document.body.appendChild(hostC)
    const schemaC = { type: 'form', actions: [], body: [{ type: 'input-color', name: 'cc', value: '#112233' }] }
    const customTranslate = (key: string, data?: Record<string, unknown>) =>
      key === 'InputColor.runtime.placeholder' ? 'HOST_TRANSLATE_COLOR' : makeTranslator('zh-CN')(key, data)
    const { VamisRoot } = await import('@maxid-open/vamis')
    const appC: App = createApp(defineComponent({
      setup() {
        return () => h(VamisRoot as any, { schema: schemaC, locale: 'zh-CN', translate: customTranslate })
      },
    }))
    appC.use(createPinia())
    appC.mount(hostC)
    mounts.push({ unmount: () => { appC?.unmount(); hostC.remove() } } as unknown as ReturnType<typeof embed>)
    await flush()
    expect(hostC.querySelector<HTMLInputElement>('.vamis-color-picker__input')?.placeholder).toBe('HOST_TRANSLATE_COLOR')
  })
})
