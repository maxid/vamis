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

function cells(host: HTMLElement) {
  const container = host.querySelector<HTMLElement>('div[style*="grid-template-columns"]')
  expect(container).not.toBeNull()
  return [...(container as HTMLElement).children] as HTMLElement[]
}

describe('Grid 2D layout', () => {
  it('places cells on the computed tracks and keeps body children', async () => {
    const { host } = mount({
      type: 'grid-2d',
      cols: 3,
      gap: 10,
      gapRow: 5,
      width: 500,
      grids: [
        { x: 1, y: 1, w: 1, h: 1, width: 100, body: [{ type: 'tpl', tpl: '甲' }, { type: 'tpl', tpl: '乙' }] },
        { x: 2, y: 1, w: 1, h: 1, height: 100, align: 'center', valign: 'middle', type: 'tpl', tpl: '丙' },
        { x: 3, y: 1, w: 1, h: 1, visible: false, type: 'tpl', tpl: '隐藏' },
      ],
    })

    await nextTick()
    const container = host.querySelector<HTMLElement>('div[style*="grid-template-columns"]')!
    expect(container.style.display).toBe('grid')
    expect(container.style.width).toBe('500px')
    expect(container.style.gridTemplateColumns).toBe('100px 1fr 1fr')
    expect(container.style.gridTemplateRows).toBe('100px')
    expect(container.style.columnGap).toBe('10px')
    expect(container.style.rowGap).toBe('5px')

    const [first, second] = cells(host)
    expect(cells(host)).toHaveLength(2)
    expect(first.textContent).toBe('甲乙')
    expect(first.style.gridColumnStart).toBe('1')
    expect(first.style.gridColumnEnd).toBe('2')
    expect(first.style.gridRowStart).toBe('1')
    expect(first.style.gridRowEnd).toBe('2')
    expect(first.style.justifySelf).toBe('stretch')
    expect(second.textContent).toBe('丙')
    expect(second.style.gridColumnStart).toBe('2')
    expect(second.style.justifySelf).toBe('center')
    expect(second.style.alignSelf).toBe('center')
  })

  it('ignores zero width/height and auto-sizes rows on height auto', async () => {
    const { host } = mount({
      type: 'grid-2d',
      cols: 2,
      rowHeight: 60,
      grids: [
        { x: 1, y: 1, w: 1, h: 1, width: 0, height: 0, type: 'tpl', tpl: '零' },
        { x: 2, y: 2, w: 1, h: 1, height: 'auto', type: 'tpl', tpl: '自适应' },
      ],
    })

    await nextTick()
    const container = host.querySelector<HTMLElement>('div[style*="grid-template-columns"]')!
    expect(container.style.gridTemplateColumns).toBe('1fr 1fr')
    expect(container.style.gridTemplateRows).toBe('60px auto')
  })
})
