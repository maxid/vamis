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
  const scoped = embed(host, schema, undefined, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

describe('Mapping cell schema', () => {
  it('passes the cell value to a nested status schema', async () => {
    const { host } = mount({
      type: 'table',
      data: { items: [{ status: 'success' }, { status: 'fail' }] },
      columns: [
        {
          name: 'status',
          label: '状态',
          type: 'mapping',
          map: { '*': { type: 'status' } },
        },
      ],
    })

    await nextTick()
    const statuses = [...host.querySelectorAll('.vamis-status')]
    expect(statuses).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-status__empty')).toHaveLength(0)
    expect(statuses[0]?.querySelector('svg')?.getAttribute('class')).toContain('icon-success')
    expect(statuses[1]?.querySelector('svg')?.getAttribute('class')).toContain('icon-fail')
  })

  it('reads the status name from the renderer schema data', async () => {
    const { host } = mount({ type: 'status', name: 'state', data: { state: 'pending' } })

    await nextTick()
    const status = host.querySelector('.vamis-status')
    expect(status?.textContent).toContain('运行中')
    expect(status?.querySelector('.vamis-status__empty')).toBeNull()
  })
})
