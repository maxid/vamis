import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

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

describe('Grid column form overrides', () => {
  it('lets a column mode override items that do not set their own', async () => {
    const { host } = mount({
      type: 'form',
      wrapWithPanel: false,
      actions: [],
      body: {
        type: 'grid',
        columns: [
          { md: 6, mode: 'horizontal', body: [{ type: 'input-text', name: 'a', label: '甲' }] },
          { md: 6, body: [{ type: 'input-text', name: 'b', label: '乙' }] },
        ],
      },
    })

    await nextTick()
    const items = [...host.querySelectorAll('.vamis-form-item')]
    expect(items).toHaveLength(2)
    expect(items[0]?.className).toContain('vamis-form-item--horizontal')
    expect(items[1]?.className).toContain('vamis-form-item--normal')
  })

  it('applies column horizontal config to labels inside the column', async () => {
    const { host } = mount({
      type: 'form',
      wrapWithPanel: false,
      mode: 'horizontal',
      actions: [],
      body: {
        type: 'grid',
        columns: [
          {
            md: 12,
            horizontal: { left: 4, right: 8 },
            body: [{ type: 'input-text', name: 'a', label: '甲' }],
          },
        ],
      },
    })

    await nextTick()
    const label = host.querySelector('.vamis-form-item__label')
    expect(label?.className).toContain('vamis-form-col--4')
  })
})
