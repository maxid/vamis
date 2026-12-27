// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ type: string; value: unknown; nativeType?: string }> = []
registerAction('b2ArrayCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  const native = event.context?.nativeEvent as { type?: string } | undefined
  events.push({ type: event.type, value: event.data.value, nativeType: native?.type })
})

afterAll(() => unregisterAction('b2ArrayCapture'))

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB2 input-array runtime contract', () => {
  it('keeps flat array row values, adds scaffold, fires host click once with nativeEvent and localizes add button zh->en', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'iaForm',
        actions: [],
        data: { colors: ['red'] },
        body: [
          {
            type: 'input-array',
            name: 'colors',
            label: 'Colors',
            items: { type: 'input-text' },
            scaffold: 'blue',
            value: ['red'],
            onEvent: { click: { actions: [{ actionType: 'b2ArrayCapture' }] } },
          },
        ],
      },
      undefined,
      { locale: 'zh-CN' } as never,
    )
    mounts.push(scoped)
    await flush()

    const inputs = () => Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input'))
    const addBtn = () => host.querySelector<HTMLButtonElement>('.vamis-combo-add')!
    expect(inputs().map((i) => i.value)).toEqual(['red'])
    expect(addBtn().textContent?.trim()).toBe('新增')

    addBtn().click()
    await flush()
    expect(inputs().map((i) => i.value)).toEqual(['red', 'blue'])
    const form = scoped.getComponentByName('iaForm') as { getData?: () => Record<string, unknown> }
    expect(Array.isArray(form.getData?.().colors)).toBe(true)
    expect(form.getData?.().colors).toEqual(['red', 'blue'])

    events.length = 0
    const label = host.querySelector<HTMLElement>('.vamis-form-item__label')!
    label.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(3)
    const hostClicks = events.filter((e) => e.type === 'click')
    expect(hostClicks).toHaveLength(1)
    expect(hostClicks[0].nativeType).toBe('click')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(addBtn().textContent?.trim()).toBe('Add')
    expect(form.getData?.().colors).toEqual(['red', 'blue'])
  })
})
