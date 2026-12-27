// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB2 formula runtime contract', () => {
  it('renders zero runtime wrapper/control DOM (wrap:false), fires no host click and still applies initSet, condition gate and NaN->0', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const notify = vi.fn()
    const scoped = embed(host, {
      type: 'form',
      name: 'fmlWrapForm',
      id: 'fmlRootForm',
      actions: [],
      data: { a: 2, b: 3 },
      body: [
        { type: 'input-number', name: 'a', label: 'A' },
        {
          type: 'formula',
          name: 'sum',
          id: 'fmlWrapTarget',
          formula: 'a + b',
          condition: 'a < 10',
          onEvent: { click: { actions: [{ actionType: 'toast', msg: 'FORMULA-CLICK' }] } },
        },
        { type: 'formula', name: 'nanOut', formula: '0 / 0' },
        { type: 'formula', name: 'condKeep', value: 'keep-init', formula: 'a * 100', condition: 'a > 100' },
      ],
    }, undefined, { notify } as never)
    mounts.push(scoped)
    await flush()

    expect(host.querySelector('#fmlWrapTarget')).toBeNull()
    expect(host.querySelectorAll('#fmlRootForm .vamis-node')).toHaveLength(1)
    expect(host.querySelectorAll('#fmlRootForm .vamis-form-item')).toHaveLength(1)
    expect(notify.mock.calls.some((c) => String(c[1]).includes('FORMULA-CLICK'))).toBe(false)

    const form = (scoped.getComponentById?.('fmlRootForm') || scoped.getComponentByName('fmlWrapForm')) as { getData?: () => Record<string, unknown> } | undefined
    expect(form).toBeTruthy()
    expect(form?.getData?.().sum).toBe(5)
    expect(form?.getData?.().nanOut).toBe(0)
    expect(form?.getData?.().condKeep).toBe('keep-init')
  })
})
