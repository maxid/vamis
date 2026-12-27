// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

type FormApiLike = {
  setValue: (name: string, value: unknown) => void
  validate: () => boolean
  getErrors: () => Record<string, string>
}

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

describe('B-FormCore Form runtime fixed messages i18n', () => {
  it('localizes validateApi and rule fallbacks with {{name}} interpolation, reactive locale switch and host preset/extendLocale priority', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url || '').includes('/validate-')) {
        return { status: 422, msg: '', data: {} }
      }
      return { status: 0, msg: '', data: {} }
    })
    const notify = vi.fn()
    const hostA = document.createElement('div')
    document.body.appendChild(hostA)
    const mA = embed(
      hostA,
      {
        type: 'form',
        name: 'i18nFormA',
        wrapWithPanel: false,
        validateOnChange: true,
        data: { age: 15 },
        api: '/api/mock-save',
        initApi: undefined,
        body: [
          { type: 'input-text', name: 'user', label: '用户', validateApi: '/validate-user' },
          { type: 'input-text', name: 'age', label: '年龄' },
        ],
        rules: [{ rule: 'age > 18', name: 'age' }],
      },
      { locale: 'zh-CN' },
      { fetcher, notify } as never,
    )
    mounts.push(mA)
    await nextTick()
    await nextTick()
    const formA = mA.getComponentByName('i18nFormA') as FormApiLike
    expect(formA).toBeTruthy()

    formA.setValue('user', 'u1')
    await vi.waitFor(() => expect(formA.getErrors().user).toBeTruthy(), { timeout: 3000 })
    expect(formA.getErrors().user).toBe('表单项「user」校验失败')

    expect(formA.validate()).toBe(false)
    expect(formA.getErrors().age).toBe('表单校验失败')

    mA.updateProps({ locale: 'en-US' })
    await nextTick()
    formA.setValue('user', 'u2')
    await vi.waitFor(() => expect(formA.getErrors().user).toBe('Form item "user" validation failed'), { timeout: 3000 })
    formA.validate()
    expect(formA.getErrors().age).toBe('Form validation failed')

    // Host later extendLocale overrides built-in key and is not clobbered by new instance registration.
    extendLocale('en-US', { 'Form.runtime.validateApiFailed': 'HOST_PRESET {{name}}' })
    formA.setValue('user', 'u3')
    await vi.waitFor(() => expect(formA.getErrors().user).toBe('HOST_PRESET user'), { timeout: 3000 })

    const hostB = document.createElement('div')
    document.body.appendChild(hostB)
    const mB = embed(
      hostB,
      {
        type: 'form',
        name: 'i18nFormB',
        wrapWithPanel: false,
        validateOnChange: true,
        body: [{ type: 'input-text', name: 'email', label: '邮箱', validateApi: '/validate-email' }],
      },
      { locale: 'en-US' },
      { fetcher, notify } as never,
    )
    mounts.push(mB)
    await nextTick()
    const formB = mB.getComponentByName('i18nFormB') as FormApiLike
    formB.setValue('email', 'b@example.com')
    await vi.waitFor(() => expect(formB.getErrors().email).toBe('HOST_PRESET email'), { timeout: 3000 })
    expect(hostB.querySelector('.vamis-form__error')?.textContent).toContain('HOST_PRESET email')
  }, 20000)
})

describe('B-FormCore Form host translate prop and business message boundary', () => {
  it('honors host translate prop over pack, core saveFailed on empty msg, and preserves custom messages/server msg', async () => {
    const { createApp, defineComponent, h, reactive } = await import('vue')
    const { createPinia } = await import('pinia')
    const { makeTranslator } = await import('@maxid-open/vamis-core')
    const { VamisRoot } = await import('@maxid-open/vamis')
    const notify = vi.fn()
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = String(api.url || '')
      if (url.includes('/check')) return { status: 400, msg: '', data: {} }
      if (url.includes('/save-fail-empty')) return { status: 500, msg: '', data: {} }
      if (url.includes('/save-fail-msg')) return { status: 500, msg: '服务端原文 msg 不改写', data: {} }
      return { status: 0, msg: '', data: {} }
    })
    const state = reactive<{ locale: string; translate?: (key: string, data?: Record<string, unknown>) => string }>({
      locale: 'zh-CN',
      translate: (key, data) =>
        key === 'Form.runtime.validateApiFailed'
          ? `HOST_TRANSLATE:${String(data?.name || '')}`
          : makeTranslator('zh-CN')(key, data),
    })
    const schema = reactive<Record<string, unknown>>({
      type: 'form',
      name: 'hostTransForm',
      wrapWithPanel: false,
      validateOnChange: true,
      api: '/save-fail-empty',
      body: [
        { type: 'input-text', name: 'user', label: '业务标签', required: true, validateApi: '/check' },
      ],
      messages: { validateFailed: '业务自定义校验文案' },
    })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp(defineComponent({
      setup() {
        return () => h(VamisRoot as never, {
          schema: schema as never,
          locale: state.locale,
          translate: state.translate,
          env: { fetcher, notify } as never,
        })
      },
    }))
    app.use(createPinia())
    app.mount(el)
    const unmount = () => {
      app.unmount()
      el.remove()
    }
    mounts.push({ unmount } as unknown as ReturnType<typeof embed>)
    for (let i = 0; i < 8; i += 1) await nextTick()

    const nativeInput = el.querySelector('input[name="user"]') as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(nativeInput, 'abc')
    nativeInput.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(el.querySelector('.vamis-form__error')?.textContent).toContain('HOST_TRANSLATE:user'), { timeout: 3000 })

    // Clear value -> business messages.validateFailed preserved verbatim on validation failure notification.
    state.translate = undefined
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(nativeInput, '')
    nativeInput.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 320))
    for (let i = 0; i < 6; i += 1) await nextTick()
    notify.mockClear()
    el.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[0] === 'error' && c[1] === '业务自定义校验文案')).toBe(true), { timeout: 3000 })

    state.locale = 'en-US'
    notify.mockClear()

    // Switch to save-fail-empty under en-US: empty server msg falls back to core Form.saveFailed en-US.
    schema.api = '/save-fail-empty'
    schema.body = [{ type: 'input-text', name: 'user', label: '业务标签' }]
    schema.messages = {}
    await nextTick()
    for (let i = 0; i < 8; i += 1) await nextTick()
    const formEl = el.querySelector('form')!
    formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[0] === 'error' && c[1] === 'Save failed')).toBe(true), { timeout: 3000 })

    schema.api = '/save-fail-msg'
    await nextTick()
    for (let i = 0; i < 8; i += 1) await nextTick()
    formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[0] === 'error' && c[1] === '服务端原文 msg 不改写')).toBe(true), { timeout: 3000 })
  }, 20000)
})
