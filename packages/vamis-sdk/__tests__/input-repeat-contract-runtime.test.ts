// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { INPUT_REPEAT_RUNTIME_LOCALES } from '../../vamis/src/renderers/form/InputRepeat.locale'
import '@maxid-open/vamis'

const changes: Array<{ value: unknown; sameName: unknown }> = []
let preventChange = false
registerAction('b2RepeatCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  changes.push({ value: event.data.value, sameName: event.data.freq })
  if (preventChange) event.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  changes.length = 0
  preventChange = false
  extendLocale('en-US', { ...INPUT_REPEAT_RUNTIME_LOCALES['en-US'] })
  extendLocale('zh-CN', { ...INPUT_REPEAT_RUNTIME_LOCALES['zh-CN'] })
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB2 input-repeat runtime contract', () => {
  it('localizes unit labels/placeholder with host preset priority, preserves 0/empty values on mount, and honors change prevented + doAction', async () => {
    extendLocale('en-US', { 'Repeat.unit.hourly': 'HOST_HOUR_LABEL' })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'repForm',
        actions: [],
        body: [
          {
            type: 'input-repeat',
            name: 'freq',
            label: '周期',
            value: 'hourly:2',
            options: 'hourly,daily,unknownfreq',
            onEvent: { change: { actions: [{ actionType: 'b2RepeatCapture' }] } },
          },
          { type: 'input-repeat', name: 'keepEmpty', value: '' },
          { type: 'input-repeat', name: 'keepZeroCount', value: 'daily:0' },
          { type: 'input-repeat', name: 'keepNumZero', value: 0 },
        ],
      },
      { locale: 'zh-CN' },
      { locale: 'zh-CN' } as never,
    )
    mounts.push(scoped)
    await flush()
    const selects = () => Array.from(host.querySelectorAll<HTMLSelectElement>('.vamis-repeat__select'))

    const form = scoped.getComponentByName('repForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    expect(data().keepEmpty).toBeUndefined()
    expect(selects()[1].value).toBe('')
    expect(data().keepZeroCount).toBe('daily:0')
    expect(data().keepNumZero).toBe(0)

    expect(selects()[0].querySelectorAll('option')[1].textContent).toBe('时')
    expect(host.querySelector('.vamis-repeat__pre')?.textContent).toBe('每')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    const optsEn = selects()[0].querySelectorAll('option')
    expect(optsEn[0].textContent).toBe('No repeat')
    expect(optsEn[1].textContent).toBe('HOST_HOUR_LABEL')
    expect(optsEn[2].textContent).toBe('Day')
    expect(optsEn[3].textContent).toBe('Unsupported')
    expect(host.querySelector('.vamis-repeat__pre')?.textContent).toBe('Per')

    const changeSelect = (value: string) => {
      const s = selects()[0]
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(s, value)
      s.dispatchEvent(new Event('change', { bubbles: true }))
    }

    preventChange = true
    changes.length = 0
    changeSelect('daily')
    await flush(6)
    expect(changes).toHaveLength(1)
    expect(changes[0]).toEqual({ value: 'daily', sameName: 'daily' })
    expect(data().freq).toBe('hourly:2')

    preventChange = false
    changeSelect('daily')
    await flush(6)
    expect(data().freq).toBe('daily')

    const api = (scoped.getComponentByName('freq') || scoped.getComponentById?.('freq')) as { doAction?: (a: unknown) => Promise<void> }
    await api.doAction?.({ actionType: 'setValue', value: 'weekly:3' })
    await flush(4)
    expect(data().freq).toBe('weekly:3')
    await api.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(data().freq).toBe('')
  })
})
