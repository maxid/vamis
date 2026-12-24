import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

type Mounted = { unmount(): void }
const mounts: Mounted[] = []

beforeEach(() => {
  for (const method of ['group', 'groupCollapsed', 'debug', 'groupEnd', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => undefined)
  }
})

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  delete (window as unknown as { enableVamisDebug?: boolean }).enableVamisDebug
  window.history.replaceState(null, '', '/')
  delete (window as unknown as { __vamisDebugPwned?: unknown }).__vamisDebugPwned
  vi.restoreAllMocks()
})

function mount(
  schema: unknown,
  env?: Record<string, unknown>,
  props?: { data?: Record<string, unknown>; locale?: string },
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props, {
    notify: () => {},
    fetcher: async () => ({ status: 0, msg: 'ok', data: {} }),
    ...env,
  } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function openPanel(): Promise<HTMLElement> {
  const toggle = document.querySelector('.vamis-debug-toggle') as HTMLElement | null
  expect(toggle).toBeTruthy()
  toggle!.click()
  await nextTick()
  const panel = document.querySelector('.vamis-debug') as HTMLElement | null
  expect(panel).toBeTruthy()
  return panel!
}

async function expandAllJson(): Promise<void> {
  for (let pass = 0; pass < 4; pass += 1) {
    const closed = Array.from(
      document.querySelectorAll<HTMLElement>('.vamis-debug-json__toggle[aria-expanded="false"]'),
    )
    if (!closed.length) break
    for (const toggle of closed) toggle.click()
    await nextTick()
  }
}

function pressEnter(input: HTMLInputElement) {
  input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
}

describe('Vamis visual debug panel', () => {
  it('stays completely off by default (no panel, no debug ids)', async () => {
    const { host } = mount({
      type: 'page',
      title: '默认关闭',
      data: { token: 'default-secret' },
      body: [{ type: 'tpl', tpl: 'Hello Vamis' }],
    })
    await nextTick()
    expect(document.querySelector('.vamis-debug')).toBeNull()
    expect(host.querySelectorAll('[data-debug-id]')).toHaveLength(0)
    expect(document.querySelectorAll('[data-vamis-debug-host]')).toHaveLength(0)
  })

  it('opens from enableVamisDebug, switches tabs, closes and supports only one panel per document', async () => {
    const a = mount(
      { type: 'page', title: 'A', body: [{ type: 'tpl', tpl: 'A' }] },
      { enableVamisDebug: true },
    )
    mount(
      { type: 'page', title: 'B', body: [{ type: 'tpl', tpl: 'B' }] },
      { enableVamisDebug: true },
    )
    await nextTick()
    expect(document.querySelectorAll('.vamis-debug')).toHaveLength(1)
    expect(a.host.querySelectorAll('[data-debug-id]').length).toBeGreaterThan(0)

    const panel = await openPanel()
    expect(panel.classList.contains('is-expanded')).toBe(true)
    expect(document.querySelector('.vamis-debug-tab')?.textContent).toContain('Log(0)')
    expect(document.querySelector('.vamis-debug-inspect')).toBeNull()

    ;(document.querySelectorAll('.vamis-debug-tab > button')[1] as HTMLElement).click()
    await nextTick()
    const inspect = document.querySelector('.vamis-debug-inspect')
    expect(inspect?.textContent).toContain('Select an element in the page to inspect it.')

    ;(document.querySelector('.vamis-debug-close') as HTMLElement).click()
    await nextTick()
    expect(document.querySelector('.vamis-debug')?.classList.contains('is-expanded')).toBe(false)
    expect(document.querySelector('.vamis-debug-content')).toBeNull()

    // 多根共享面板：先卸一个仍在，最后一个卸载后连同 host 收掉。
    a.scoped.unmount()
    await nextTick()
    expect(document.querySelectorAll('.vamis-debug')).toHaveLength(1)
    mounts.pop()?.unmount()
    await nextTick()
    expect(document.querySelectorAll('.vamis-debug')).toHaveLength(0)
    expect(document.querySelectorAll('[data-vamis-debug-host]')).toHaveLength(0)
  })

  it('supports window.enableVamisDebug and ?vamisDebug=1 activation', async () => {
    ;(window as unknown as { enableVamisDebug?: boolean }).enableVamisDebug = true
    mount({ type: 'page', body: [{ type: 'tpl', tpl: 'window' }] })
    await nextTick()
    expect(document.querySelectorAll('.vamis-debug')).toHaveLength(1)
    while (mounts.length) mounts.pop()?.unmount()
    await nextTick()
    expect(document.querySelectorAll('.vamis-debug')).toHaveLength(0)
    delete (window as unknown as { enableVamisDebug?: boolean }).enableVamisDebug

    window.history.replaceState(null, '', '/?vamisDebug=1')
    mount({ type: 'page', body: [{ type: 'tpl', tpl: 'url' }] })
    await nextTick()
    expect(document.querySelectorAll('.vamis-debug')).toHaveLength(1)
  })

  it('inspects a component, renders its data chain and masks sensitive values', async () => {
    const { host } = mount(
      {
        type: 'page',
        title: '数据链',
        data: {
          profile: { name: 'Vamis' },
          token: 'page-secret-token',
          __hidden: 'hidden-secret',
        },
        body: [
          {
            type: 'form',
            name: 'debugForm',
            title: '用户资料',
            data: { nickname: 'Vami', password: 'form-secret' },
            body: [
              { type: 'input-text', name: 'nickname', label: '昵称' },
              { type: 'input-password', name: 'password', label: '密码' },
            ],
          },
        ],
      },
      { enableVamisDebug: true },
      { data: { rootKey: 'root-value', rootToken: 'root-secret-token' } },
    )
    await nextTick()
    await openPanel()

    const input = host.querySelector('input[name="nickname"]') as HTMLInputElement
    expect(input).toBeTruthy()
    input.click()
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-debug-inspect')?.textContent).toContain(
        'Component: input-text',
      )
    })
    expect(document.querySelector('.vamis-debug-footer')).toBeTruthy()
    await expandAllJson()

    const panel = document.querySelector('.vamis-debug') as HTMLElement
    const text = panel.textContent || ''
    expect(text).toContain('Data Level-0')
    expect(text).toContain('Data Level-1')
    expect(text).toContain('nickname')
    expect(text).toContain('Vami')
    expect(text).toContain('Vamis')
    expect(text).toContain('rootKey')
    expect(text).toContain('root-value')
    expect(text).toContain('[已脱敏]')
    for (const leaked of [
      'page-secret-token',
      'form-secret',
      'root-secret-token',
      'hidden-secret',
      '__hidden',
      '__env',
      '__scoped',
    ]) {
      expect(text, leaked).not.toContain(leaked)
    }
  })

  it('captures API and action logs and scrubs URLs, headers and payload values', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: 'ok',
      data: { token: 'response-secret', safe: 'Vamis', password: 'response-pass' },
    }))
    const { host } = mount(
      {
        type: 'page',
        title: '日志',
        initApi: '/api/profile?token=url-secret&page=1',
        body: [
          {
            type: 'button',
            label: '运行动作',
            onEvent: {
              click: {
                actions: [{ actionType: 'toast', args: { msg: 'saved' } }],
              },
            },
          },
        ],
      },
      { enableVamisDebug: true, fetcher },
    )
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    await nextTick()
    ;(host.querySelector('button') as HTMLButtonElement).click()
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-debug')?.textContent).toBeDefined()
    })
    await nextTick()
    await openPanel()
    await vi.waitFor(() => {
      const tab = document.querySelector('.vamis-debug-tab')?.textContent || ''
      expect(tab).not.toContain('Log(0)')
    })
    await expandAllJson()
    const text = (document.querySelector('.vamis-debug') as HTMLElement).textContent || ''
    expect(text).toContain('[api] request GET /api/profile?token=***&page=1')
    expect(text).toContain('[api] response')
    expect(text).toContain('[action] run action toast')
    expect(text).toContain('[action] action end event')
    expect(text).toContain('[已脱敏]')
    for (const leaked of ['url-secret', 'response-secret', 'response-pass']) {
      expect(text, leaked).not.toContain(leaked)
    }

    ;(document.querySelector('.vamis-debug-log > button') as HTMLButtonElement).click()
    await nextTick()
    expect(document.querySelector('.vamis-debug-tab')?.textContent).toContain('Log(0)')
    expect(document.querySelector('.vamis-debug-logLine')).toBeNull()
  })

  it('evaluates expressions on masked data only and never runs arbitrary JS', async () => {
    const { host } = mount(
      {
        type: 'page',
        title: '表达式',
        data: { name: 'Vamis', token: 'expr-secret-token' },
        body: [{ type: 'tpl', tpl: '<span class="debug-expression-target">Hello</span>' }],
      },
      { enableVamisDebug: true },
    )
    await nextTick()
    await openPanel()
    ;(host.querySelector('.debug-expression-target') as HTMLElement).click()
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-debug-footer')).toBeTruthy()
    })
    const input = document.querySelector('.vamis-debug-footer input') as HTMLInputElement
    expect(input).toBeTruthy()

    input.value = 'token'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    pressEnter(input)
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-debug-log')?.textContent).toContain(
        'evaluate expression `token`',
      )
    })
    let text = (document.querySelector('.vamis-debug') as HTMLElement).textContent || ''
    expect(text).toContain('[已脱敏]')
    expect(text).not.toContain('expr-secret-token')

    input.value = "${name + '!'}"
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    pressEnter(input)
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-debug-log')?.textContent).toContain('Vamis!')
    })

    input.value = 'window.__vamisDebugPwned = 1'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    pressEnter(input)
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-debug-log')?.textContent).toContain(
        '[error] evaluate expression `window.__vamisDebugPwned = 1`',
      )
    })
    expect((window as unknown as { __vamisDebugPwned?: unknown }).__vamisDebugPwned).toBeUndefined()
    text = (document.querySelector('.vamis-debug') as HTMLElement).textContent || ''
    expect(text).not.toContain('expr-secret-token')
  })

  it('moves left/right and resizes the panel', async () => {
    mount(
      { type: 'page', title: '位置', body: [{ type: 'tpl', tpl: '位置' }] },
      { enableVamisDebug: true },
    )
    await nextTick()
    const panel = await openPanel()
    const move = document.querySelector('.vamis-debug-changePosition i') as HTMLElement
    expect(move.getAttribute('title')).toBe('move to left')
    move.click()
    await nextTick()
    expect(panel.classList.contains('is-left')).toBe(true)
    expect(
      document.querySelector('.vamis-debug-changePosition i')?.getAttribute('title'),
    ).toBe('move to right')
    ;(document.querySelector('.vamis-debug-changePosition i') as HTMLElement).click()
    await nextTick()
    expect(panel.classList.contains('is-left')).toBe(false)

    const resize = document.querySelector('.vamis-debug-resize') as HTMLElement
    resize.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 1000 }))
    window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 980 }))
    await nextTick()
    expect(panel.style.width).toBe('440px')
    window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  })
})
