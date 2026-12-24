import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, props?: Parameters<typeof embed>[2]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props)
  mounts.push(scoped)
  return { host, scoped }
}

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, label: `L${i + 1}` }))

describe('PaginationWrapper client paging', () => {
  it('slices inputName to outputName and forwards currentPage / lastPage', async () => {
    const { host } = mount({
      type: 'page',
      data: { rows: rows(5) },
      body: [
        {
          type: 'pagination-wrapper',
          inputName: 'rows',
          outputName: 'pageRows',
          perPage: 2,
          body: {
            type: 'tpl',
            tpl: 'p=${currentPage} last=${lastPage} n=${pageRows.length} first=${pageRows[0].id}',
          },
        },
      ],
    })
    await vi.waitFor(() => expect(host.textContent).toContain('p=1 last=3 n=2 first=1'))
    const page2 = [...host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find(
      (li) => li.textContent?.trim() === '2',
    )!
    page2.click()
    await vi.waitFor(() => expect(host.textContent).toContain('p=2 last=3 n=2 first=3'))
  })

  it('does not clamp page when the data shrinks (Amis PaginationStore.switchTo semantics)', async () => {
    const { host, scoped } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'pagination-wrapper',
            inputName: 'rows',
            outputName: 'pageRows',
            perPage: 2,
            body: { type: 'tpl', tpl: 'p=${currentPage} last=${lastPage} n=${pageRows.length}' },
          },
        ],
      },
      { data: { rows: rows(5) } },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('p=1 last=3 n=2'))
    const page3 = [...host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find(
      (li) => li.textContent?.trim() === '3',
    )!
    page3.click()
    await vi.waitFor(() => expect(host.textContent).toContain('p=3 last=3 n=1'))
    scoped.updateProps({ data: { rows: rows(3) } })
    await nextTick()
    // Amis keeps page=3 and lastPage becomes 2; slice beyond the end is empty (no auto clamp).
    await vi.waitFor(() => expect(host.textContent).toContain('p=3 last=2 n=0'))
  })

  it('renders pager position top / bottom / none and supports maxButtons / showPageInput', async () => {
    const make = (position: string) =>
      mount({
        type: 'page',
        data: { items: rows(9) },
        body: [
          {
            type: 'pagination-wrapper',
            position,
            perPage: 2,
            maxButtons: 3,
            showPageInput: true,
            body: { type: 'tpl', tpl: 'body' },
          },
        ],
      }).host
    const top = make('top')
    await vi.waitFor(() => expect(top.querySelector('[data-vamis-pagination]')).toBeTruthy())
    expect(top.querySelector('[data-vamis-pagination-wrapper]')?.firstElementChild?.getAttribute('data-vamis-pagination-wrapper-pager')).not.toBeNull()
    expect(top.querySelector('[data-pagination="go"]')).toBeTruthy()

    const bottom = make('bottom')
    await vi.waitFor(() => expect(bottom.querySelector('[data-vamis-pagination]')).toBeTruthy())
    expect(bottom.querySelector('[data-vamis-pagination-wrapper]')?.lastElementChild?.getAttribute('data-vamis-pagination-wrapper-pager')).not.toBeNull()

    const none = make('none')
    await nextTick()
    expect(none.querySelector('[data-vamis-pagination]')).toBeNull()
    expect(none.textContent).toContain('body')
  })
})
