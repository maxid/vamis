import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { makeTranslator, VamisRoot as CoreVamisRoot } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []
const extraApps: Array<() => void> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  while (extraApps.length) extraApps.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

interface FormItemComponentProbe {
  validateFormItem?: () => Promise<{ error: string; value: unknown }>
  validateControl?: () => Promise<unknown> | unknown
}

function mountFormItem(id: string, locale: string, extraSchema: Record<string, unknown> = {}, envExtra: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    {
      type: 'form',
      body: [
        {
          id,
          type: 'input-text',
          name: 'city',
          label: '业务城市标签',
          ...extraSchema,
        },
      ],
    },
    { locale, data: extraSchema.static ? {} : { city: 'ok' } },
    { notify: () => {}, ...envExtra } as never,
  )
  mounted.push(scoped)
  return { host, scoped }
}

describe('G4 FormItem runtime fixed fallback i18n', () => {
  it('translates validateFormItem fallback per instance locale and env.translate override without touching Error.message or business staticPlaceholder, and cleans styles/state on switch', async () => {
    const a = mountFormItem('fi-loc-a', 'zh-CN', { description: '业务描述原文' })
    const b = mountFormItem('fi-loc-b', 'en-US', { static: true, staticPlaceholder: '业务静态占位原文' })
    await flush()

    const compA = a.scoped.getComponentById('fi-loc-a') as FormItemComponentProbe | undefined
    const compB = b.scoped.getComponentById('fi-loc-b') as FormItemComponentProbe | undefined
    expect(compA?.validateFormItem).toBeTypeOf('function')
    expect(compB?.validateFormItem).toBeTypeOf('function')

    compA!.validateControl = async () => { throw 'raw-non-error-rejection' }
    compB!.validateControl = async () => { throw 'raw-non-error-rejection' }
    expect((await compA!.validateFormItem!()).error).toBe('表单验证失败')
    expect((await compB!.validateFormItem!()).error).toBe('Form validation failed')

    compA!.validateControl = async () => { throw new Error('EXACT-UPSTREAM-MESSAGE') }
    expect((await compA!.validateFormItem!()).error).toBe('EXACT-UPSTREAM-MESSAGE')

    compB!.validateControl = async () => false
    expect((await compB!.validateFormItem!()).error).toBe('Form validation failed')

    a.scoped.updateProps({ locale: 'en-US' })
    await flush()
    compA!.validateControl = async () => false
    expect((await compA!.validateFormItem!()).error).toBe('Form validation failed')
    expect((await compB!.validateFormItem!()).error).toBe('Form validation failed')
    expect(b.host.textContent).toContain('业务静态占位原文')
    expect(b.host.textContent).not.toContain('Static')

    a.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect((await compA!.validateFormItem!()).error).toBe('表单验证失败')

    const defaultPlaceholder = mountFormItem('fi-loc-default', 'en-US', { static: true })
    await flush()
    expect(defaultPlaceholder.host.querySelector('.vamis-form-static__placeholder')?.textContent).toBe('-')

    const hostEl = document.createElement('div')
    document.body.appendChild(hostEl)
    let hostScoped: { getComponentById?: (id: string) => unknown } | undefined
    const hostApp: App = createApp({
      render: () =>
        h(CoreVamisRoot as never, {
          ref: (r: unknown) => {
            hostScoped = (r as { scoped?: typeof hostScoped } | null)?.scoped
          },
          schema: { type: 'form', body: [{ id: 'fi-loc-host', type: 'input-text', name: 'city', label: '业务城市标签' }] },
          data: { city: 'ok' },
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'FormItem.runtime.validateFailed'
              ? '宿主定制校验失败'
              : makeTranslator('zh-CN')(key, data),
        }),
    })
    hostApp.use(createPinia())
    hostApp.mount(hostEl)
    extraApps.push(() => {
      hostApp.unmount()
      hostEl.remove()
    })
    await flush()
    const compHost = hostScoped?.getComponentById?.('fi-loc-host') as FormItemComponentProbe | undefined
    expect(compHost?.validateFormItem).toBeTypeOf('function')
    compHost!.validateControl = async () => false
    expect((await compHost!.validateFormItem!()).error).toBe('宿主定制校验失败')
    expect(a.host.textContent).toContain('业务描述原文')
  }, 30000)
})
