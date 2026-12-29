import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, data ? { data } : undefined, { notify: () => {}, ...(env || {}) } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 2) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

function parseTpl<T = any>(host: HTMLElement, prefix: string): T {
  const hit = [...host.querySelectorAll('.vamis-html')]
    .map((node) => node.textContent || '')
    .find((text) => text.startsWith(prefix))
  return JSON.parse((hit || prefix).slice(prefix.length)) as T
}

describe('MatrixCheckboxes source reload and value merge', () => {
  it('reloads source when interpolated data changes and merges rows/columns into value', async () => {
    const calls: string[] = []
    const fetcher = vi.fn(async (api: { url: string }) => {
      calls.push(api.url)
      const tenant = api.url.includes('tenant=b') ? 'b' : 'a'
      return {
        status: 0,
        data: {
          columns: [{ label: `Col ${tenant}`, col: tenant }],
          rows: [{ label: `Row ${tenant}`, row: tenant }],
          value: [[{ checked: true }]],
        },
      }
    })
    const { host, scoped } = mount(
      {
        type: 'form',
        body: [
          { type: 'matrix-checkboxes', id: 'mx-src', name: 'mx', source: '/api/matrix?tenant=${tenant}' },
          { type: 'tpl', tpl: 'MX=${mx|json}' },
        ],
      },
      { tenant: 'a' },
      { fetcher },
    )
    await flush(4)
    expect(calls[0]).toContain('/api/matrix?tenant=a')
    expect(host.querySelector('thead')?.textContent).toContain('Col a')
    expect(parseTpl(host, 'MX=')[0][0]).toMatchObject({ checked: true, col: 'a', row: 'a' })

    scoped.updateProps({ data: { tenant: 'b' } })
    await flush(5)
    expect(calls.some((url) => url.includes('/api/matrix?tenant=b'))).toBe(true)
    expect(host.querySelector('thead')?.textContent).toContain('Col b')
    expect(parseTpl(host, 'MX=')[0][0]).toMatchObject({ checked: true, col: 'b', row: 'b' })

    const beforeReload = calls.length
    const api = scoped.getComponentById('mx-src') as { reload?: () => Promise<void> } | undefined
    expect(api?.reload).toBeTruthy()
    await api!.reload!()
    await flush(4)
    expect(calls.length).toBe(beforeReload + 1)
  })

  it('keeps selected radio checked on repeated click and handles onEvent setValue via setData', async () => {
    const host = mount(
      {
        type: 'form',
        body: [
          {
            type: 'matrix-checkboxes',
            id: 'mx-id',
            name: 'm',
            multiple: false,
            singleSelectMode: 'column',
            columns: [{ label: 'C1' }, { label: 'C2' }],
            rows: [{ label: 'R1' }, { label: 'R2' }],
          },
          {
            type: 'button',
            label: 'assign',
            onEvent: {
              click: {
                actions: [
                  {
                    actionType: 'setValue',
                    componentId: 'mx-id',
                    args: {
                      value: [
                        [{ checked: true }, { checked: true }],
                        [{ checked: false }, { checked: true }],
                      ],
                    },
                  },
                ],
              },
            },
          },
          { type: 'tpl', tpl: 'M=${m|json}' },
        ],
      },
    ).host
    await flush(3)
    const cells = host.querySelectorAll<HTMLElement>('.vamis-matrix tbody td .vamis-matrix__check')
    expect(cells).toHaveLength(4)
    cells[0].click()
    await flush(2)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('"checked":true')
    const checkedAfterFirst = parseTpl(host, 'M=').map((col: any[]) => col.map((cell) => cell.checked))
    expect(checkedAfterFirst).toEqual([[true, false], [false, false]])
    cells[0].click()
    await flush(2)
    const checkedAfterSecond = parseTpl(host, 'M=').map((col: any[]) => col.map((cell) => cell.checked))
    expect(checkedAfterSecond).toEqual([[true, false], [false, false]])

    const assignButton = [...host.querySelectorAll('button')].find((btn) => btn.textContent?.trim() === 'assign')
    expect(assignButton).toBeTruthy()
    assignButton!.click()
    await flush(3)
    const assigned = parseTpl(host, 'M=').map((col: any[]) => col.map((cell) => cell.checked))
    expect(assigned).toEqual([[true, true], [false, true]])
  })

  it('does not refetch when source URL does not interpolate changing data', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      data: { columns: [{ label: 'C', col: 'c' }], rows: [{ label: 'R', row: 'r' }] },
    }))
    const { host, scoped } = mount(
      {
        type: 'form',
        body: [
          { type: 'matrix-checkboxes', name: 'mx', source: '/api/matrix-static' },
          { type: 'tpl', tpl: 'OTHER=${other}' },
        ],
      },
      { other: '1' },
      { fetcher },
    )
    await flush(4)
    expect(fetcher).toHaveBeenCalledTimes(1)
    scoped.updateProps({ data: { other: '2' } })
    await flush(4)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(host.querySelector('thead')?.textContent).toContain('C')
  })
})
