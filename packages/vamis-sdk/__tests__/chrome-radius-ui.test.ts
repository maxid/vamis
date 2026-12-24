import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-vamis-radius')
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function buttonByText(root: ParentNode, text: string) {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => (button.textContent || '').trim() === text,
  )
}

describe('Vamis chrome radius global switch', () => {
  it('leaves the default Amis-aligned state unset', async () => {
    const { host } = mount({
      type: 'page',
      title: '圆角默认',
      body: [
        { type: 'panel', title: '面板', body: '内容' },
        { type: 'form', title: '表单', body: [{ type: 'input-text', name: 'a', label: 'A' }] },
        { type: 'card', title: '卡片', body: '内容' },
      ],
    })
    await nextTick()
    const root = host.querySelector<HTMLElement>('.vamis-root')
    expect(root).toBeTruthy()
    expect(root!.getAttribute('data-vamis-radius')).toBeNull()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBeNull()
  })

  it('rounds the runtime root and teleported dialog host via env.chromeRadius', async () => {
    const { host, scoped } = mount(
      {
        type: 'page',
        body: {
          type: 'button',
          label: '打开弹框',
          actionType: 'dialog',
          dialog: {
            title: '提示',
            body: [{ type: 'form', body: [{ type: 'input-text', name: 'a', label: 'A' }] }],
          },
        },
      },
      { chromeRadius: 'round' },
    )
    await nextTick()
    const root = host.querySelector<HTMLElement>('.vamis-root')
    expect(root?.getAttribute('data-vamis-radius')).toBe('round')
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBe('round')

    const button = buttonByText(host, '打开弹框')
    expect(button).toBeTruthy()
    button!.click()
    await vi.waitFor(() =>
      expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeTruthy(),
    )
    // Teleport 到 body：documentElement 上的属性让 Dialog 仍吃到同一套 chrome token。
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBe('round')

    scoped.unmount()
    mounts.pop()
    await nextTick()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBeNull()
  })

  it('reference-counts multiple rounded roots and restores a host attribute', async () => {
    const first = mount({ type: 'page', body: '1' }, { chromeRadius: 'round' })
    const second = mount({ type: 'page', body: '2' }, { chromeRadius: 'round' })
    await nextTick()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBe('round')
    first.scoped.unmount()
    mounts.splice(mounts.indexOf(first.scoped), 1)
    await nextTick()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBe('round')
    second.scoped.unmount()
    mounts.splice(mounts.indexOf(second.scoped), 1)
    await nextTick()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBeNull()

    document.documentElement.setAttribute('data-vamis-radius', 'round')
    const third = mount({ type: 'page', body: '3' }, { chromeRadius: 'round' })
    await nextTick()
    third.scoped.unmount()
    mounts.splice(mounts.indexOf(third.scoped), 1)
    await nextTick()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBe('round')
  })

  it('keeps the legacy schema rounded field out of Page / Form rendering', async () => {
    const { host } = mount(
      {
        type: 'page',
        rounded: true,
        body: [
          {
            type: 'form',
            rounded: true,
            panelClassName: 'rounded-lg',
            body: [{ type: 'input-text', name: 'a', label: 'A' }],
          },
        ],
      },
      undefined,
    )
    await nextTick()
    expect(document.documentElement.getAttribute('data-vamis-radius')).toBeNull()
    expect(host.querySelector('.vamis-page.is-rounded')).toBeNull()
    expect(host.querySelector('.vamis-form-panel.is-rounded')).toBeNull()
  })
})
