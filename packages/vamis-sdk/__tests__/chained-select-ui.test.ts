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
})
