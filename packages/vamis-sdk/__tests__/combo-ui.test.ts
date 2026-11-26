import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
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
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return host
}

describe('Combo chrome', () => {
  it('renders Amis icon delete and default-size add controls', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [
          { answer: 'A' },
          { answer: 'B' },
        ],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        addable: true,
        items: [
          { type: 'radio', name: 'selected', columnClassName: 'no-grow' },
          { type: 'input-text', name: 'answer' },
        ],
      },
    })

    await nextTick()

    const remove = host.querySelector<HTMLButtonElement>('.vamis-combo-del')
    expect(remove?.getAttribute('aria-label')).toBe('删除')
    expect(remove?.textContent?.trim()).toBe('')
    expect(remove?.querySelector('svg')).not.toBeNull()

    const add = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent?.trim() === '新增',
    )
    expect(add?.querySelector('svg')).not.toBeNull()
    expect(add?.getAttribute('data-size')).toBe('default')
  })
})
