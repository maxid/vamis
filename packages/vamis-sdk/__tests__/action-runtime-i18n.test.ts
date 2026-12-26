import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { extendLocale, makeTranslator, resetToasts, useToastState } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { ACTION_EVENT_LOCALES } from '../../vamis/src/renderers/Action.locale'
import { validateComponentContractLocales } from '../../vamis/src/contracts'
import { ACTION_CONTRACT } from '../../vamis/src/renderers/Action.meta'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await nextTick()
  resetToasts()
  extendLocale('en-US', { 'Action.runtime.failed': 'Operation failed' })
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function mountRoot(options: {
  schema: Record<string, unknown>
  locale?: string
  translate?: (key: string, data?: Record<string, unknown>) => string
  env?: Record<string, unknown>
}) {
  const state = reactive({
    locale: options.locale || 'zh-CN',
    translate: options.translate,
    env: options.env || {},
  })
  const el = document.createElement('div')
  document.body.appendChild(el)
  let app: App | null = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema: options.schema,
            locale: state.locale,
            translate: state.translate,
            env: state.env,
          })
      },
    }),
  )
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app?.unmount()
    app = null
    el.remove()
  })
  return {
    el,
    state,
    async clickButton() {
      await flush()
      const btn = el.querySelector<HTMLElement>('button[data-slot="button"], button')
      expect(btn, 'real Action button rendered').toBeTruthy()
      btn!.click()
      await flush()
    },
  }
}

function lastToastBody(): string | undefined {
  const items = useToastState().items
  return items[items.length - 1]?.body
}

describe('Action runtime failed fallback i18n via generic component runtime locale', () => {
  it('declares Action.runtime.failed in Action.locale.ts for zh-CN and en-US without breaking contract locale validation', () => {
    expect(ACTION_EVENT_LOCALES['zh-CN']['Action.runtime.failed']).toBe('操作失败')
    expect(ACTION_EVENT_LOCALES['en-US']['Action.runtime.failed']).toBe('Operation failed')
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])
  })

  it('independent VamisRoot shows zh/en fallback for non-Error throws and keeps Error.message exact across locale changes', async () => {
    resetToasts()
    const root = mountRoot({
      locale: 'en-US',
      schema: {
        type: 'action',
        label: 'Run',
        onClick: () => {
          throw 'non-error-boom'
        },
      },
    })
    await flush()
    await root.clickButton()
    expect(lastToastBody()).toBe('Operation failed')
    expect(document.querySelector('.vamis-toast__body')?.textContent).toContain('Operation failed')

    root.state.locale = 'zh-CN'
    await flush()
    await root.clickButton()
    expect(lastToastBody()).toBe('操作失败')

    root.state.locale = 'en-US'
    await flush()
    await root.clickButton()
    expect(lastToastBody()).toBe('Operation failed')
  })

  it('keeps Error("exact-message") verbatim in both zh and en', async () => {
    resetToasts()
    const root = mountRoot({
      locale: 'zh-CN',
      schema: {
        type: 'action',
        label: 'Run',
        onClick: () => {
          throw new Error('exact-message')
        },
      },
    })
    await root.clickButton()
    expect(lastToastBody()).toBe('exact-message')
    root.state.locale = 'en-US'
    await flush()
    await root.clickButton()
    expect(lastToastBody()).toBe('exact-message')
  })

  it('honors host pre-set and later extendLocale overrides plus explicit VamisRoot translate prop', async () => {
    resetToasts()
    extendLocale('en-US', { 'Action.runtime.failed': 'Host preset failed' })
    const presetRoot = mountRoot({
      locale: 'en-US',
      schema: { type: 'action', label: 'A', onClick: () => { throw 'x' } },
    })
    await presetRoot.clickButton()
    expect(lastToastBody()).toBe('Host preset failed')

    extendLocale('en-US', { 'Action.runtime.failed': 'Host later failed' })
    const laterRoot = mountRoot({
      locale: 'en-US',
      schema: { type: 'action', label: 'B', onClick: () => { throw 'x' } },
    })
    await laterRoot.clickButton()
    expect(lastToastBody()).toBe('Host later failed')
    // 新挂载实例 setup 再次注册同一 pack，也不得覆盖宿主后续 extendLocale。
    extendLocale('en-US', { 'Action.runtime.failed': 'Host override after later mount' })
    await laterRoot.clickButton()
    expect(lastToastBody()).toBe('Host override after later mount')

    extendLocale('en-US', { 'Action.runtime.failed': 'Operation failed' })
    const translateRoot = mountRoot({
      locale: 'en-US',
      translate: (key, data) =>
        key === 'Action.runtime.failed' ? 'Explicit translate failed' : makeTranslator('en-US')(key, data),
      schema: { type: 'action', label: 'C', onClick: () => { throw 'x' } },
    })
    await translateRoot.clickButton()
    expect(lastToastBody()).toBe('Explicit translate failed')
  })

  it('applies the same localized fallback in the second catch branch without overwriting user confirmText or Error.message', async () => {
    resetToasts()
    const seenConfirms: string[] = []
    let throwAsError = false
    const root = mountRoot({
      locale: 'en-US',
      env: {
        confirm: async (msg: string) => {
          seenConfirms.push(msg)
          if (throwAsError) throw new Error('confirm-exact-error')
          throw 'confirm-non-error'
        },
      },
      schema: {
        type: 'button',
        label: 'Confirm action',
        onEvent: {
          click: {
            actions: [{ actionType: 'ajax', url: '/api/mock/action-locale', confirmText: '用户确认文案 Sure?' }],
          },
        },
      },
    })
    await root.clickButton()
    expect(seenConfirms).toEqual(['用户确认文案 Sure?'])
    expect(lastToastBody()).toBe('Operation failed')

    root.state.locale = 'zh-CN'
    await flush()
    await root.clickButton()
    expect(lastToastBody()).toBe('操作失败')
    expect(seenConfirms[1]).toBe('用户确认文案 Sure?')

    throwAsError = true
    await root.clickButton()
    expect(lastToastBody()).toBe('confirm-exact-error')
  })
})
