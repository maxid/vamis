import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

async function flushMicrotasks() {
  for (let i = 0; i < 6; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

describe('CRUD column fixed sticky support', () => {
  it('applies sticky position, logical offsets and classes only to fixed left/right columns', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'page',
        data: { items: [{ id: 1, a: 'A1', b: 'B1', c: 'C1', d: 'D1' }] },
        body: {
          type: 'crud',
          source: '${items}',
          columns: [
            { name: 'a', label: '首固定', width: 100, fixed: 'left' },
            { name: 'b', label: '普通列' },
            { name: 'c', label: '次左固定', width: 80, fixed: 'left' },
            { name: 'd', label: '右固定', fixed: 'right' },
          ],
        },
      },
      undefined,
      { notify: vi.fn() },
    )
    mounts.push(scoped)
    await flushMicrotasks()

    const heads = [...host.querySelectorAll<HTMLElement>('thead th')]
    const firstRowCells = [...host.querySelectorAll<HTMLElement>('tbody tr:first-child td')]
    expect(heads.length).toBe(4)
    expect(firstRowCells.length).toBe(4)

    const leftHead = heads[0]
    expect(leftHead.style.position).toBe('sticky')
    expect(leftHead.style.insetInlineStart).toBe('0px')
    expect(leftHead.style.backgroundColor).toBeTruthy()
    expect(Number(leftHead.style.zIndex)).toBeGreaterThan(0)
    expect(leftHead.classList.contains('is-sticky-left')).toBe(true)
    expect(leftHead.classList.contains('is-sticky-last-left')).toBe(false)
    expect(leftHead.style.insetInlineEnd).toBe('')

    const plainHead = heads[1]
    expect(plainHead.style.position).toBe('')
    expect(plainHead.style.insetInlineStart).toBe('')
    expect(plainHead.style.insetInlineEnd).toBe('')
    expect(plainHead.style.zIndex).toBe('')
    expect(plainHead.classList.contains('is-sticky')).toBe(false)

    const secondLeftHead = heads[2]
    expect(secondLeftHead.style.position).toBe('sticky')
    expect(secondLeftHead.style.insetInlineStart).toBe('100px')
    expect(secondLeftHead.classList.contains('is-sticky-last-left')).toBe(true)

    const rightHead = heads[3]
    expect(rightHead.style.position).toBe('sticky')
    expect(rightHead.style.insetInlineEnd).toBe('0px')
    expect(rightHead.classList.contains('is-sticky-right')).toBe(true)
    expect(rightHead.classList.contains('is-sticky-first-right')).toBe(true)
    expect(rightHead.style.insetInlineStart).toBe('')

    expect(firstRowCells[0].style.position).toBe('sticky')
    expect(firstRowCells[0].style.insetInlineStart).toBe('0px')
    expect(firstRowCells[1].style.position).toBe('')
    expect(firstRowCells[1].style.insetInlineStart).toBe('')
    expect(firstRowCells[1].classList.contains('is-sticky')).toBe(false)
    expect(firstRowCells[2].style.position).toBe('sticky')
    expect(firstRowCells[2].style.insetInlineStart).toBe('100px')
    expect(firstRowCells[3].style.position).toBe('sticky')
    expect(firstRowCells[3].style.insetInlineEnd).toBe('0px')
  })

  it('does not treat fixed none or fixed true as sticky columns', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'crud',
        data: { items: [{ id: 1, a: 'x', b: 'y' }] },
        columns: [
          { name: 'a', label: 'A', fixed: 'none' },
          { name: 'b', label: 'B', fixed: true },
        ],
      },
      undefined,
      { notify: vi.fn() },
    )
    mounts.push(scoped)
    await flushMicrotasks()

    for (const th of host.querySelectorAll<HTMLElement>('thead th')) {
      expect(th.style.position).toBe('')
      expect(th.classList.contains('is-sticky')).toBe(false)
    }
  })
})
