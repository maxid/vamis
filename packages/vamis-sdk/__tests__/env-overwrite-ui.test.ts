import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

function stubViewport(matches: boolean) {
  let current = matches
  const listeners = new Set<() => void>()
  const media = {
    get matches() {
      return current
    },
    media: '(max-width: 768px)',
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  }
  vi.stubGlobal('matchMedia', vi.fn(() => media))
  return {
    set(next: boolean) {
      current = next
      for (const cb of [...listeners]) cb()
    },
  }
}

function mount(
  schema: unknown,
  props?: Parameters<typeof embed>[2],
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  mounts.push(embed(host, schema, props, env))
  return host
}

describe('VamisRoot envOverwrite', () => {
  it('applies mobile overrides to the whole tree and keeps Flex mobile layout', async () => {
    stubViewport(true)
    const host = mount({
      type: 'page',
      body: [
        { type: 'tpl', tpl: '桌面标题', mobile: { tpl: '移动标题' } },
        {
          type: 'flex',
          direction: 'row',
          mobile: { direction: 'column' },
          items: [{ type: 'tpl', tpl: 'A', mobile: { tpl: 'A-mobile' } }],
        },
      ],
    })
    await vi.waitFor(() => expect(host.textContent).toContain('移动标题'))
    expect(host.textContent).toContain('A-mobile')
    expect(host.textContent).not.toContain('桌面标题')
    const flex = [...host.querySelectorAll<HTMLElement>('div')].find(
      (el) => el.style.display === 'flex' && el.style.flexDirection === 'column',
    )
    expect(flex).toBeTruthy()
  })

  it('lets locale win over mobile on the same node', async () => {
    stubViewport(true)
    const host = mount(
      {
        type: 'page',
        body: [
          {
            type: 'tpl',
            tpl: '默认',
            'en-US': { tpl: 'English' },
            mobile: { tpl: '移动覆盖' },
          },
          { type: 'tpl', tpl: '子项', mobile: { tpl: '子项-手机' } },
        ],
      },
      { locale: 'en-US' },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('English'))
    expect(host.textContent).not.toContain('移动覆盖')
    expect(host.textContent).toContain('子项-手机')
  })

  it('updates when the viewport media query changes', async () => {
    const viewport = stubViewport(false)
    const host = mount({
      type: 'page',
      body: [{ type: 'tpl', tpl: '桌面', mobile: { tpl: '移动' } }],
    })
    await nextTick()
    expect(host.textContent).toContain('桌面')
    viewport.set(true)
    await vi.waitFor(() => expect(host.textContent).toContain('移动'))
    viewport.set(false)
    await vi.waitFor(() => expect(host.textContent).toContain('桌面'))
  })
})

describe('Service schemaApi envOverwrite', () => {
  it('applies mobile overrides to fetched service schema', async () => {
    stubViewport(true)
    const fetcher = vi.fn(async () => ({
      status: 0,
      data: {
        type: 'tpl',
        tpl: '服务桌面',
        mobile: { tpl: '服务移动' },
      },
    }))
    const host = mount(
      { type: 'page', body: [{ type: 'service', schemaApi: '/api/schema' }] },
      undefined,
      { fetcher },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('服务移动'))
    expect(host.textContent).not.toContain('服务桌面')
  })
})
