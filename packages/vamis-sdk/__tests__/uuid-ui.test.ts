import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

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
  return host
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('UUID', () => {
  it('renders nothing and writes a uuid to a nested path', async () => {
    const host = mount({
      type: 'form',
      body: [
        { type: 'uuid', name: 'user.token' },
        { type: 'tpl', tpl: '${user|json}' },
      ],
    })
    await flush()
    expect(host.querySelector('input')).toBeNull()
    expect(host.querySelector('.vamis-uuid')).toBeNull()
    const data = JSON.parse(host.querySelector('.vamis-html')?.textContent || '{}')
    expect(typeof data.token).toBe('string')
    expect(data.token).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    expect(data).not.toHaveProperty('user.token')
  })

  it('honors length and keeps an existing value', async () => {
    const generated = mount({
      type: 'form',
      body: [
        { type: 'uuid', name: 'id', length: 8 },
        { type: 'tpl', tpl: '${id}' },
      ],
    })
    await flush()
    expect(generated.querySelector('.vamis-html')?.textContent).toHaveLength(8)

    const keep = mount(
      {
        type: 'form',
        body: [
          { type: 'uuid', name: 'id', length: 8 },
          { type: 'tpl', tpl: '${id}' },
        ],
      },
      { id: 'existing' },
    )
    await flush()
    expect(keep.querySelector('.vamis-html')?.textContent).toBe('existing')
  })
})
