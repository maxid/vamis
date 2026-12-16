import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('Control', () => {
  it('exposes the named value to the body schema', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'control',
            name: 'foo',
            label: '只读值',
            body: { type: 'tpl', tpl: '值是${value}' },
          },
        ],
      },
      { foo: 'bar' },
    )

    await flush()
    expect(host.textContent).toContain('只读值')
    expect(host.textContent).toContain('值是bar')
  })

  it('renders the control alias and forwards disabled to the child', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'control',
          name: 'foo',
          disabled: true,
          control: { type: 'input-text', name: 'inner' },
        },
      ],
    })

    await flush()
    expect(host.querySelector<HTMLInputElement>('input')?.disabled).toBe(true)
  })
})
