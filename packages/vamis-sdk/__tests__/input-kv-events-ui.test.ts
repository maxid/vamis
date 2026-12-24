import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data: Record<string, unknown>, notify: ReturnType<typeof vi.fn>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, { notify } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return host
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

const events = {
  add: { actions: [{ actionType: 'toast', args: { msg: 'ADD:${event.data.value|json}' } }] },
  delete: {
    actions: [{
      actionType: 'toast',
      args: { msg: 'DEL:${event.data.key}:${event.data.item.key}:${event.data.value|json}' },
    }],
  },
}

describe('InputKV add/delete events', () => {
  it('dispatches add with the value before insertion and delete with key/item/value', async () => {
    const notify = vi.fn()
    const host = mount(
      {
        type: 'form',
        body: [
          { type: 'input-kv', name: 'css', onEvent: events },
          { type: 'tpl', tpl: '值:${css|json}' },
        ],
      },
      { css: { color: 'red' } },
      notify,
    )
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await flush()
    await flush()
    expect(notify.mock.calls[0]?.[1]).toContain('ADD:|raw|[{"key":"color","value":"red"}]'.replace('|raw|', ''))
    expect(host.textContent).toContain('"color":"red"')

    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await flush()
    await flush()
    expect(notify.mock.calls[1]?.[1]).toContain('DEL:0:color:')
  })

  it('allows preventDefault to block add and delete', async () => {
    const notify = vi.fn()
    const host = mount(
      {
        type: 'form',
        body: [
          {
            type: 'input-kv',
            name: 'css',
            onEvent: {
              add: { actions: [{ actionType: 'preventDefault' }] },
              delete: { actions: [{ actionType: 'preventDefault' }] },
            },
          },
          { type: 'tpl', tpl: '值:${css|json}' },
        ],
      },
      { css: { color: 'red' } },
      notify,
    )
    await flush()
    const before = host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await flush()
    expect(host.querySelectorAll('.vamis-combo-item').length).toBe(1)
    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await flush()
    expect(host.querySelectorAll('.vamis-combo-item').length).toBe(1)
    expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe(before)
  })
})
