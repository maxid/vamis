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

  it('static mode shows only the selected label, and itemSchema drops the card chrome', async () => {
    const host = mount({
      type: 'form',
      static: true,
      data: { select: 'b' },
      body: [
        {
          type: 'list-select',
          name: 'select',
          options: [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
          ],
        },
      ],
    })
    await flush()
    const items = [...host.querySelectorAll<HTMLElement>('.vamis-list-select__item')]
    expect(items.map((el) => el.textContent?.trim())).toEqual(['Option B'])
    expect(items[0].classList.contains('is-active')).toBe(false)
    expect(items[0].classList.contains('is-static')).toBe(true)

    host.replaceChildren()
    const custom = mount({
      type: 'form',
      body: [
        {
          type: 'list-select',
          name: 'select',
          itemSchema: { type: 'tpl', tpl: '卡:${label}' },
          options: [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
          ],
        },
      ],
    })
    await flush()
    const cards = [...custom.querySelectorAll<HTMLElement>('.vamis-list-select__item')]
    expect(cards.every((el) => el.classList.contains('is-custom'))).toBe(true)
    expect(custom.textContent).toContain('卡:Option A')
    expect(custom.textContent).toContain('卡:Option B')

    const html = mount({
      type: 'form',
      body: [
        {
          type: 'list-select',
          name: 'select',
          value: 1,
          options: [
            { value: 0, body: '<div class="text-md">套餐 A</div>' },
            { value: 1, body: '<div class="text-md">套餐 B</div>' },
          ],
        },
      ],
    })
    await flush()
    const htmlCards = [...html.querySelectorAll<HTMLElement>('.vamis-list-select__item')]
    expect(htmlCards.every((el) => el.classList.contains('is-custom'))).toBe(false)
    expect(html.textContent).toContain('套餐 A')
    expect(html.textContent).toContain('套餐 B')
    htmlCards[1].click()
    await flush()
    expect(htmlCards[1].classList.contains('is-active')).toBe(true)
  })
})
describe('ListSelect activeItemSchema', () => {
  it('uses activeItemSchema only for active option when itemSchema exists', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'list-select',
          name: 'select',
          itemClassName: 'custom-card',
          itemSchema: { type: 'tpl', tpl: '普通:${label}' },
          activeItemSchema: { type: 'tpl', tpl: '激活:${label}' },
          options: [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
          ],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.custom-card')).toBeTruthy()
    expect(host.textContent).toContain('普通:Option A')
    host.querySelector<HTMLElement>('.vamis-list-select__item')?.click()
    await flush()
    expect(host.textContent).toContain('激活:Option A')
    expect(host.textContent).toContain('普通:Option B')
  })

  it('ignores activeItemSchema when itemSchema is not configured', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'list-select',
          name: 'select',
          activeItemSchema: { type: 'tpl', tpl: '激活:${label}' },
          options: [{ label: 'Option A', value: 'a' }],
        },
      ],
    })
    await flush()
    expect(host.textContent).not.toContain('激活:')
    expect(host.querySelector('.vamis-list-select__label')?.textContent).toContain('Option A')
  })

  it('submits the form on double click when submitOnDBClick is true', async () => {
    const calls: string[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        api: '/api/save',
        body: [
          {
            type: 'list-select',
            name: 'select',
            submitOnDBClick: true,
            options: [
              { label: 'Option A', value: 'a' },
              { label: 'Option B', value: 'b' },
            ],
          },
          { type: 'tpl', tpl: '值:${select}' },
        ],
      },
      {},
      {
        notify: () => {},
        fetcher: async (api: unknown) => {
          calls.push(String(api))
          return { status: 0, data: {} }
        },
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()
    const item = [...host.querySelectorAll<HTMLElement>('.vamis-list-select__item')][1]
    item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await flush()
    await flush()
    expect(host.textContent).toContain('值:b')
    expect(calls.length).toBeGreaterThan(0)
  })

  it('does not submit on double click without submitOnDBClick', async () => {
    const calls: string[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        api: '/api/save',
        body: [
          {
            type: 'list-select',
            name: 'select',
            options: [{ label: 'Option A', value: 'a' }],
          },
        ],
      },
      {},
      {
        notify: () => {},
        fetcher: async (api: unknown) => {
          calls.push(String(api))
          return { status: 0, data: {} }
        },
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()
    host.querySelector<HTMLElement>('.vamis-list-select__item')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await flush()
    expect(calls).toHaveLength(0)
  })
})
