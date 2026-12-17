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
  const scoped = embed(
    host,
    schema,
    {},
    {
      notify: () => {},
      fetcher: async (_api: unknown, ctx: { level?: number }) => {
        const level = Number(ctx?.level ?? 0)
        if (level >= 2) return { status: 0, data: [] }
        return {
          status: 0,
          data: [
            { label: `A${level}`, value: 'a' },
            { label: `B${level}`, value: 'b' },
          ],
        }
      },
    } as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return host
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('ChainedSelect', () => {
  it('loads the next level from source using the selected parent', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'chained-select',
          name: 'select3',
          label: '链式下拉',
          source: '/api/mock2/options/chainedOptions?parentId=$parentId&level=$level',
          value: 'a,b',
        },
        { type: 'tpl', tpl: '值:${select3}' },
      ],
    })
    await flush()
    await flush()
    const singles = [...host.querySelectorAll('.vamis-select__single')].map((el) => el.textContent?.trim())
    expect(singles).toEqual(['A0', 'B1'])
    expect(host.textContent).toContain('值:a,b')
    expect(host.querySelector('.vamis-chained-select__spinner')).toBeNull()
  })

  it('shows a spinner instead of the next select while that level is loading', async () => {
    let release: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        body: [
          {
            type: 'chained-select',
            name: 'select3',
            source: '/api/mock2/options/chainedOptions?parentId=$parentId&level=$level',
            value: 'a',
          },
        ],
      },
      {},
      {
        notify: () => {},
        fetcher: async (_api: unknown, ctx: { level?: number }) => {
          const level = Number(ctx?.level ?? 0)
          if (level >= 1) await gate
          if (level >= 2) return { status: 0, data: [] }
          return {
            status: 0,
            data: [
              { label: `A${level}`, value: 'a' },
              { label: `B${level}`, value: 'b' },
            ],
          }
        },
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()
    await flush()
    expect([...host.querySelectorAll('.vamis-select__single')].map((el) => el.textContent?.trim())).toEqual(['A0'])
    expect(host.querySelectorAll('.vamis-select')).toHaveLength(1)
    expect(host.querySelector('.vamis-chained-select__spinner')).toBeTruthy()
    release?.()
    await flush()
    await flush()
    expect([...host.querySelectorAll('.vamis-select__single')].map((el) => el.textContent?.trim())).toEqual(['A0'])
    expect(host.querySelectorAll('.vamis-select')).toHaveLength(2)
    expect(host.textContent).toContain('请选择')
    expect(host.querySelector('.vamis-chained-select__spinner')).toBeNull()
  })

  it('autoComplete fetches options with term when searching a level', async () => {
    const terms: string[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        body: [
          {
            type: 'chained-select',
            name: 'select3',
            source: '/api/mock2/options/chainedOptions?parentId=$parentId&level=$level',
            autoComplete: '/api/mock2/options/autoComplete?term=$term',
          },
        ],
      },
      {},
      {
        notify: () => {},
        fetcher: async (api: { url?: string }, ctx: { term?: unknown; level?: number }) => {
          const url = String(api?.url ?? '')
          if (url.includes('/autoComplete')) {
            const term = String(ctx?.term ?? new URL(url, 'http://localhost').searchParams.get('term') ?? '')
            terms.push(term)
            return {
              status: 0,
              data: [{ label: `hit ${term}`, value: term }],
            }
          }
          const level = Number(ctx?.level ?? 0)
          if (level >= 1) return { status: 0, data: [] }
          return {
            status: 0,
            data: [
              { label: 'Apple', value: 'a' },
              { label: 'Banana', value: 'b' },
            ],
          }
        },
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()
    await flush()
    const trigger = host.querySelector('.vamis-select__input') as HTMLElement
    trigger.click()
    await flush()
    const input = document.querySelector('.vamis-select__search-input') as HTMLInputElement
    expect(input).toBeTruthy()
    input.value = 'ap'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush()
    expect(terms).toContain('ap')
    const labels = [...document.querySelectorAll('.vamis-select__item-label')].map((el) => el.textContent?.trim())
    expect(labels).toEqual(['hit ap'])
  })

  it('searchable locally filters the current level without autoComplete', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'chained-select',
          name: 'select3',
          searchable: true,
          source: '/api/mock2/options/chainedOptions?parentId=$parentId&level=$level',
        },
      ],
    })
    await flush()
    await flush()
    const trigger = host.querySelector('.vamis-select__input') as HTMLElement
    trigger.click()
    await flush()
    const input = document.querySelector('.vamis-select__search-input') as HTMLInputElement
    expect(input).toBeTruthy()
    input.value = 'B0'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    const labels = [...document.querySelectorAll('.vamis-select__item-label')].map((el) => el.textContent?.trim())
    expect(labels).toEqual(['B0'])
  })

  it('opens a bottom PopUp on mobile and writes the wheel pick only after confirm', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'chainedMobileForm',
        body: [
          {
            type: 'chained-select',
            name: 'select3',
            source: '/api/mock2/options/chainedOptions?parentId=$parentId&level=$level',
          },
        ],
      },
      {},
      {
        mobileUI: true,
        notify: () => {},
        fetcher: async (_api: unknown, ctx: { level?: number }) => {
          const level = Number(ctx?.level ?? 0)
          if (level >= 1) return { status: 0, data: [] }
          return {
            status: 0,
            data: [
              { label: 'A0', value: 'a' },
              { label: 'B0', value: 'b' },
            ],
          }
        },
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()
    await flush()
    const trigger = host.querySelector('.vamis-select__input') as HTMLElement
    trigger.click()
    await flush()
    const popup = document.querySelector('.vamis-popup')
    expect(popup).toBeTruthy()
    expect(document.querySelector('.vamis-select__popover')).toBeNull()
    expect(host.querySelector('.vamis-select')?.classList.contains('is-mobile')).toBe(true)
    const form = scoped.getComponentByName('chainedMobileForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form?.getData?.()?.select3).toBeUndefined()
    const wheelItems = [...document.querySelectorAll('.vamis-cal-wheel-item')]
    expect(wheelItems.map((el) => el.textContent?.trim())).toEqual(['A0', 'B0'])
    ;(wheelItems[1] as HTMLElement).click()
    await flush()
    expect(form?.getData?.()?.select3).toBeUndefined()
    ;(document.querySelector('.vamis-popup__ok') as HTMLElement).click()
    await flush()
    await flush()
    expect(form?.getData?.()?.select3).toBe('b')
  })

  it('cancel on the mobile PopUp does not write the current level', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'form',
        name: 'chainedMobileCancel',
        body: [
          {
            type: 'chained-select',
            name: 'select3',
            source: '/api/mock2/options/chainedOptions?parentId=$parentId&level=$level',
            value: 'a',
          },
        ],
      },
      {},
      {
        mobileUI: true,
        notify: () => {},
        fetcher: async (_api: unknown, ctx: { level?: number }) => {
          const level = Number(ctx?.level ?? 0)
          if (level >= 1) return { status: 0, data: [] }
          return {
            status: 0,
            data: [
              { label: 'A0', value: 'a' },
              { label: 'B0', value: 'b' },
            ],
          }
        },
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    await flush()
    await flush()
    ;(host.querySelector('.vamis-select__input') as HTMLElement).click()
    await flush()
    const wheelItems = [...document.querySelectorAll('.vamis-cal-wheel-item')]
    ;(wheelItems[1] as HTMLElement).click()
    await flush()
    ;(document.querySelector('.vamis-popup__cancel') as HTMLElement).click()
    await flush()
    const form = scoped.getComponentByName('chainedMobileCancel') as {
      getData?: () => Record<string, unknown>
    }
    expect(form?.getData?.()?.select3).toBe('a')
    expect(document.querySelector('.vamis-popup.is-in')).toBeNull()
  })
})
