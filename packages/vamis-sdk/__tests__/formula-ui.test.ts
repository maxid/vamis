import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

describe('Formula target action', () => {
  it('applies when a button targets the formula id', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'formulaForm',
      actions: [],
      data: { a: 3, b: 4 },
      body: [
        {
          type: 'formula',
          name: 'sum',
          id: 'theFormula',
          value: 0,
          formula: 'a + b',
          initSet: false,
          autoSet: false,
        },
        { type: 'button', label: '计算', target: 'theFormula' },
      ],
    })

    await nextTick()
    expect(host.querySelectorAll('input')).toHaveLength(0)
    const form = scoped.getComponentByName('formulaForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form.getData?.()?.sum).not.toBe(7)

    const button = [...host.querySelectorAll('button')].find(
      (item) => (item.textContent || '').trim() === '计算',
    )
    button?.click()
    await vi.waitFor(() => {
      expect(form.getData?.()?.sum).toBe(7)
    })
  })
})
