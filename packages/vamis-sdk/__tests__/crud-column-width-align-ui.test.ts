import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import { normalizeColWidth } from '../../vamis/src/renderers/table/column-style'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema,
    { data },
    { notify: () => {} } as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return host
}

async function flush() {
  await nextTick()
  await nextTick()
}

const columns = [
  { name: 'id', label: '编号列', width: '210', align: 'right' },
  { name: 'name', label: '姓名', align: 'left' },
]

describe('CRUD / Table column width & align', () => {
  it('normalizes numeric strings and numbers to px', () => {
    expect(normalizeColWidth(210)).toBe('210px')
    expect(normalizeColWidth('210')).toBe('210px')
    expect(normalizeColWidth('210px')).toBe('210px')
    expect(normalizeColWidth('30%')).toBe('30%')
    expect(normalizeColWidth('')).toBeUndefined()
    expect(normalizeColWidth(NaN)).toBeUndefined()
  })

  it('applies column width and align on CRUD table head and body cells', async () => {
    const host = mount(
      {
        type: 'crud',
        id: 'u:crud-wa',
        mode: 'table',
        source: [{ id: 1, name: '张三' }],
        columns,
      },
      { items: [{ id: 1, name: '张三' }] },
    )
    await flush()

    const th = Array.from(host.querySelectorAll('th')).find((el) => el.textContent?.includes('编号列'))
    expect(th).toBeDefined()
    expect((th as HTMLElement).style.width).toBe('210px')
    expect((th as HTMLElement).style.textAlign).toBe('right')

    const tds = host.querySelectorAll('tbody td')
    expect(tds.length).toBeGreaterThan(0)
    expect((tds[0] as HTMLElement).style.textAlign).toBe('right')
  })

  it('applies normalized string width and align on Table head', async () => {
    const host = mount({
      type: 'table',
      id: 'u:table-wa',
      data: [{ id: 1, name: '张三' }],
      columns,
    })
    await flush()

    const th = Array.from(host.querySelectorAll('th')).find((el) => el.textContent?.includes('编号列'))
    expect(th).toBeDefined()
    expect((th as HTMLElement).style.width).toBe('210px')
    expect((th as HTMLElement).style.textAlign).toBe('right')
  })
})
