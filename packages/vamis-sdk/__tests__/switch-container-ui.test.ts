import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, env ?? ({ notify: () => {} } as Parameters<typeof embed>[3]))
  mounts.push(scoped)
  return { host, scoped }
}

describe('SwitchContainer layout', () => {
  it('renders only the first visible state', async () => {
    const { host } = mount(
      {
        type: 'switch-container',
        items: [
          { title: '状态1', body: '状态内容 1', visibleOn: '${state == "a"}' },
          { title: '状态2', body: '状态内容 2', visibleOn: '${state == "b"}' },
          { title: '状态2 副本', body: '重复内容', visibleOn: '${state == "b"}' },
        ],
      },
      { state: 'b' },
    )

    await nextTick()
    const container = host.querySelector('[data-vamis-switch-container]')
    expect(container?.textContent).toContain('状态内容 2')
    expect(container?.textContent).not.toContain('状态内容 1')
    expect(container?.textContent).not.toContain('重复内容')
  })

  it('forwards disabled to the active body', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'switch-container',
        disabled: true,
        items: [{ title: '状态1', body: { type: 'input-text', name: 'a', label: 'A' } }],
      },
    })

    await nextTick()
    const input = host.querySelector('input')
    expect(input).not.toBeNull()
    expect(input?.disabled).toBe(true)
  })

  it('dispatches click through onEvent', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'switch-container',
        items: [{ title: '状态1', body: '状态内容' }],
        onEvent: {
          click: {
            actions: [{ actionType: 'toast', args: { msgType: 'info', msg: '点击状态容器' } }],
          },
        },
      },
      undefined,
      { notify } as Parameters<typeof embed>[3],
    )

    await nextTick()
    host.querySelector<HTMLElement>('[data-vamis-switch-container]')?.click()
    await vi.waitFor(() => {
      expect(notify).toHaveBeenCalledWith('info', '点击状态容器', expect.anything())
    })
  })
})
