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
  const scoped = embed(host, schema, {}, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return host
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('ListSelect', () => {
  it('renders cards, writes the value, and clears the active card', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'list-select',
          name: 'select',
          clearable: true,
          options: [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
          ],
        },
        { type: 'tpl', tpl: '值:${select}' },
      ],
    })
    await flush()
    const items = () => [...host.querySelectorAll<HTMLElement>('.vamis-list-select__item')]
    expect(items().map((el) => el.textContent?.trim())).toEqual(['Option A', 'Option B'])
    items()[1].click()
    await flush()
    expect(items()[1].classList.contains('is-active')).toBe(true)
    expect(host.textContent).toContain('值:b')
    items()[1].click()
    await flush()
    expect(items().some((el) => el.classList.contains('is-active'))).toBe(false)
    expect(host.textContent).not.toContain('值:b')
  })

  it('shows the option image inside the card', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'list-select',
          name: 'select',
          options: [{ label: 'OptionA', value: 'a', image: 'https://suda.cdn.bcebos.com/amis/images/alice-macaw.jpg' }],
        },
      ],
    })
    await flush()
    const img = host.querySelector<HTMLImageElement>('.vamis-list-select__image img')
    expect(img?.getAttribute('src')).toBe('https://suda.cdn.bcebos.com/amis/images/alice-macaw.jpg')
    expect(img?.alt).toBe('OptionA')
  })
})