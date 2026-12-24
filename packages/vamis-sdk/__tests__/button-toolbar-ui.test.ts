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

describe('ButtonToolbar layout', () => {
  it('uses the Amis inline-flex toolbar and keeps its buttons', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'button-toolbar',
          label: '按钮组',
          buttons: [
            { type: 'button', label: '按钮' },
            { type: 'submit', label: '提交' },
            { type: 'reset', label: '重置' },
          ],
        },
      ],
    })

    await nextTick()
    const toolbar = host.querySelector<HTMLElement>('[data-vamis-button-toolbar]')
    expect(toolbar).not.toBeNull()
    expect(toolbar?.classList.contains('inline-flex')).toBe(true)
    expect(toolbar?.classList.contains('flex-wrap')).toBe(true)
    expect(toolbar?.classList.contains('items-center')).toBe(true)
    expect(toolbar?.classList.contains('justify-start')).toBe(true)
    expect([...(toolbar?.querySelectorAll('button') ?? [])].map((button) => button.textContent?.trim())).toEqual([
      '按钮',
      '提交',
      '重置',
    ])
    expect(host.querySelector('.vamis-form-item__label')?.textContent).toContain('按钮组')
  })

  it('accepts body as a buttons alias', async () => {
    const { host } = mount({
      type: 'button-toolbar',
      body: [{ type: 'button', label: '甲' }],
    })

    await nextTick()
    expect(host.querySelector('[data-vamis-button-toolbar]')?.textContent).toContain('甲')
  })
})
