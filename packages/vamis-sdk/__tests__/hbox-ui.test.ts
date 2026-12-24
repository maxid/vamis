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
  return { host, scoped }
}

function formItems(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLElement>('[data-hbox-col] .vamis-form-item')]
}

describe('HBox column form scope', () => {
  it('lets a column mode override subFormMode', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'hbox',
        subFormMode: 'row',
        columns: [
          { mode: 'inline', body: { type: 'input-text', name: 'a', label: 'A' } },
          { body: { type: 'input-text', name: 'b', label: 'B' } },
        ],
      },
    })

    await nextTick()
    const [first, second] = formItems(host)
    expect(first.classList.contains('vamis-form-item--inline')).toBe(true)
    expect(second.classList.contains('vamis-form-item--row')).toBe(true)
  })

  it('lets a column horizontal override subFormHorizontal', async () => {
    const { host } = mount({
      type: 'form',
      mode: 'horizontal',
      body: {
        type: 'hbox',
        subFormHorizontal: { left: 3, right: 8 },
        columns: [
          { horizontal: { left: 4, right: 7 }, body: { type: 'input-text', name: 'a', label: 'A' } },
          { body: { type: 'input-text', name: 'b', label: 'B' } },
        ],
      },
    })

    await nextTick()
    const items = formItems(host)
    const labels = items.map((item) => item.querySelector('.vamis-form-item__label'))
    expect(labels[0]?.classList.contains('vamis-form-col--4')).toBe(true)
    expect(labels[1]?.classList.contains('vamis-form-col--3')).toBe(true)
    expect(items[0].querySelector('.vamis-form-item__value')?.classList.contains('vamis-form-col--7')).toBe(true)
    expect(items[1].querySelector('.vamis-form-item__value')?.classList.contains('vamis-form-col--8')).toBe(true)
  })
})
