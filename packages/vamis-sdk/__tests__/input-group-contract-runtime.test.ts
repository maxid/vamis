// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ type: string; nativeType?: string }> = []
registerAction('b2GroupCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  events.push({ type: event.type, nativeType: (event.context?.nativeEvent as { type?: string } | undefined)?.type })
})

afterAll(() => unregisterAction('b2GroupCapture'))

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

describe('B-FormB2 input-group runtime contract', () => {
  it('renders controls fallback without child labels, keeps action label, aggregates partial validation with custom delimiter and fires no proprietary change', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'igForm',
      actions: [],
      body: [
        {
          type: 'input-group',
          name: 'grp',
          label: '组合标题',
          controls: [
            { type: 'input-text', name: 'c1', label: '子项一', required: true, validations: { isEmail: true, minLength: 5 } },
            { type: 'input-text', name: 'c2', label: '子项二' },
            { type: 'action', label: '动作子钮' },
          ],
          validationConfig: { errorMode: 'partial', delimiter: ' | ' },
          onEvent: {
            change: { actions: [{ actionType: 'b2GroupCapture' }] },
            click: { actions: [{ actionType: 'b2GroupCapture' }] },
          },
        },
      ],
    }, undefined, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush()

    expect(host.querySelector('.vamis-input-group')?.classList.contains('is-partial')).toBe(true)
    expect(host.textContent).toContain('动作子钮')
    expect(host.textContent).not.toContain('子项一')
    expect(host.querySelectorAll('.vamis-input-group input')).toHaveLength(2)

    events.length = 0
    const firstInput = host.querySelector<HTMLInputElement>('.vamis-input-group input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(firstInput, 'abc')
    firstInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(4)
    expect(events.filter((e) => e.type === 'change')).toHaveLength(0)

    const submitBtn = document.createElement('button')
    void submitBtn
    const form = scoped.getComponentByName('igForm') as { validate?: () => Promise<unknown> }
    if (form.validate) await form.validate()
    else {
      const scopedWithApi = form as unknown as { doAction?: (a: unknown) => Promise<unknown> }
      await scopedWithApi.doAction?.({ actionType: 'submit' })
    }
    await flush(6)
    expect(host.textContent).toContain('(1)子项一:')
    expect(host.textContent).toContain(' | ')

    events.length = 0
    const outer = host.querySelector('.vamis-input-group')!.closest('.vamis-node')!
    outer.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(3)
    const clicks = events.filter((e) => e.type === 'click')
    expect(clicks).toHaveLength(1)
    expect(clicks[0].nativeType).toBe('click')
  })
})
