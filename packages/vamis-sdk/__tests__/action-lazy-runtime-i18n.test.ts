import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { makeTranslator, resetToasts, useToastState } from '@maxid-open/vamis-core'

let app: App | null = null

afterEach(async () => {
  app?.unmount()
  app = null
  resetToasts()
  await nextTick()
  document.body.innerHTML = ''
})

async function flushUntilButton(el: HTMLElement): Promise<HTMLElement> {
  for (let i = 0; i < 40; i += 1) {
    await nextTick()
    const btn = el.querySelector<HTMLElement>('button[data-slot="button"], button')
    if (btn) return btn
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`lazy Action button did not mount: ${el.innerHTML}`)
}

describe('lazy renderer path runtime Action locale registration', () => {
  it('registers Action runtime fallback only when Action chunk loads, without editor or full register.ts', async () => {
    expect(makeTranslator('en-US')('Action.runtime.failed')).toBe('Action.runtime.failed')
    expect(makeTranslator('zh-CN')('Action.runtime.failed')).toBe('Action.runtime.failed')
    expect(makeTranslator('en-US')('Action.runtime.countDown')).toBe('Action.runtime.countDown')
    expect(makeTranslator('zh-CN')('Action.runtime.countDown')).toBe('Action.runtime.countDown')

    const lazyMod = await import('../../vamis/src/lazy')
    expect(makeTranslator('en-US')('Action.runtime.failed')).toBe('Action.runtime.failed')
    expect(makeTranslator('zh-CN')('Action.runtime.failed')).toBe('Action.runtime.failed')
    expect(makeTranslator('en-US')('Action.runtime.countDown')).toBe('Action.runtime.countDown')
    expect(makeTranslator('zh-CN')('Action.runtime.countDown')).toBe('Action.runtime.countDown')

    const state = reactive({ locale: 'en-US' })
    const el = document.createElement('div')
    document.body.appendChild(el)
    app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(lazyMod.VamisRoot as never, {
              locale: state.locale,
              schema: {
                type: 'button',
                label: 'Lazy action',
                onClick: () => {
                  throw 'lazy-non-error'
                },
              },
            })
        },
      }),
    )
    app.use(createPinia())
    app.mount(el)

    const button = await flushUntilButton(el)
    expect(makeTranslator('en-US')('Action.runtime.countDown')).toBe('Wait for ${timeLeft}s')
    expect(makeTranslator('zh-CN')('Action.runtime.countDown')).toBe('${timeLeft} 秒')
    button.click()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await nextTick()
    expect(useToastState().items[useToastState().items.length - 1]?.body).toBe('Operation failed')

    state.locale = 'zh-CN'
    for (let i = 0; i < 5; i += 1) await nextTick()
    button.click()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await nextTick()
    expect(useToastState().items[useToastState().items.length - 1]?.body).toBe('操作失败')
  })
})
