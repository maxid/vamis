import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed, type EmbedEnv } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete (globalThis as any).__probeConnect
  delete (globalThis as any).__probeDisconnect
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: EmbedEnv,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...(env || {}),
  })
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 8) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

async function waitFor(check: () => boolean, timeout = 3000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function setInput(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function clickText(host: HTMLElement, text: string): HTMLElement {
  const el = [...host.querySelectorAll<HTMLElement>('button, a')].find(
    (node) => node.textContent?.trim() === text,
  )
  if (!el) throw new Error(`button not found: ${text}`)
  el.click()
  return el
}

function fetchSpy(impl: (api: any, data?: any) => unknown) {
  return vi.fn(async (api: any, data?: any) => impl(api, data))
}

describe('Alert close event', () => {
  it('dispatches close through onEvent and hides after the event', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'alert',
        body: '可关闭提示',
        showCloseButton: true,
        onEvent: {
          close: { actions: [{ actionType: 'toast', args: { msg: 'closed' } }] },
        },
        level: 'success',
      },
      undefined,
      { notify },
    )
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-alert__close')!.click()
    await flush(16)
    expect(notify.mock.calls.some((call) => String(call[1]).includes('closed'))).toBe(true)
    expect(host.querySelector('.vamis-alert')).toBeNull()
  })

  it('preventDefault on close keeps the alert mounted', async () => {
    const { host } = mount({
      type: 'alert',
      body: '拦截关闭',
      showCloseButton: true,
      onEvent: { close: { actions: [{ actionType: 'preventDefault' }] } },
    })
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-alert__close')!.click()
    await flush(16)
    expect(host.querySelector('.vamis-alert')).toBeTruthy()
  })
})

describe('Audio skin and live stream', () => {
  it('renders cxd skin classes and controls in configured order', async () => {
    const { host } = mount({
      type: 'audio',
      inline: false,
      rates: [1, 1.5, 2],
      controls: ['time', 'rates', 'play', 'process', 'volume'],
    })
    await flush()
    const root = host.querySelector('.vamis-audio')!
    expect(root.classList.contains('vamis-audio--inline')).toBe(false)
    expect(root.querySelector('.vamis-audio__original')?.tagName).toBe('AUDIO')
    const controls = [...root.querySelectorAll('.vamis-audio__controls > *')].map((el) => el.className)
    expect(controls.map((c) => String(c).split(' ')[0])).toEqual([
      'vamis-audio__times',
      'vamis-audio__rates',
      'vamis-audio__play',
      'vamis-audio__process',
      'vamis-audio__volume',
    ])
    expect(root.querySelector('.vamis-audio__rates')?.textContent?.trim()).toBe('x1.0')
    expect(root.querySelector('.vamis-audio__times')?.textContent?.trim()).toBe('0:00 / 0:00')
    expect(root.querySelector('.vamis-audio__play svg')?.getAttribute('viewBox')).toBe('0 0 14 16')
  })

  it('renders no controls when controls is empty and hides rates without rates', async () => {
    const { host } = mount({ type: 'audio', controls: [] })
    await flush()
    expect(host.querySelector('.vamis-audio__controls')?.children.length).toBe(0)

    const second = mount({ type: 'audio' })
    await flush()
    expect(second.host.querySelector('.vamis-audio__rates')).toBeNull()
    expect(second.host.querySelector('.vamis-audio__play')).toBeTruthy()
  })

  it('switches playback rate and mute state', async () => {
    const { host } = mount({
      type: 'audio',
      src: '/demo.mp3',
      controls: ['rates', 'volume'],
      rates: [1, 1.5, 2],
    })
    await flush()
    host.querySelector<HTMLElement>('.vamis-audio__rates')!.click()
    await flush()
    const items = [...host.querySelectorAll<HTMLElement>('.vamis-audio__rate-item')]
    expect(items.map((el) => el.textContent?.trim())).toEqual(['x1.0', 'x1.5', 'x2.0'])
    items[1].click()
    await flush()
    const audio = host.querySelector('audio')!
    expect(audio.playbackRate).toBe(1.5)
    expect(host.querySelector('.vamis-audio__rates')?.textContent?.trim()).toBe('x1.5')

    host.querySelector('.vamis-audio__volume')!.dispatchEvent(new MouseEvent('mouseenter'))
    await flush()
    const control = host.querySelector('.vamis-audio__volume-control')
    expect(control).toBeTruthy()
    control!.querySelector<HTMLElement>('.vamis-audio__volume-icon')!.click()
    await flush()
    expect(audio.muted).toBe(true)
    expect(host.querySelector('.vamis-audio__volume-control svg')?.getAttribute('viewBox')).toBe('0 0 1024 1024')
  })

  it('shows live stream seekable duration and seeks without NaN', async () => {
    const { host } = mount({ type: 'audio', src: 'https://live.example/stream', controls: ['time', 'process'] })
    await flush()
    const audio = host.querySelector('audio')!
    Object.defineProperty(audio, 'duration', { configurable: true, get: () => Infinity })
    Object.defineProperty(audio, 'seekable', {
      configurable: true,
      get: () => ({ length: 1, start: () => 0, end: () => 42 }),
    })
    let currentTime = 0
    Object.defineProperty(audio, 'currentTime', {
      configurable: true,
      get: () => currentTime,
      set: (value: number) => {
        currentTime = value
      },
    })
    audio.dispatchEvent(new Event('canplay'))
    await flush()
    expect(host.querySelector('.vamis-audio__times')?.textContent?.trim()).toBe('0:00 / 0:42')
    const range = host.querySelector<HTMLInputElement>('.vamis-audio__process input')!
    range.value = '0.5'
    range.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(currentTime).toBe(21)
  })
})

describe('Tasks checkApi polling and submitApi', () => {
  const rows = [
    { key: 'a', label: '任务甲', status: 2, remark: '运行中' },
    { key: 'b', label: '任务乙', status: 4 },
  ]

  it('fetches checkApi on mount, updates rows and stops polling when no loading item', async () => {
    vi.useFakeTimers()
    let calls = 0
    const fetcher = fetchSpy(() => {
      calls += 1
      return {
        status: 0,
        data:
          calls === 1
            ? [{ key: 'a', label: '任务甲', status: 2 }]
            : [{ key: 'a', label: '任务甲', status: 4, remark: '<b>完成</b>' }, { key: 'b', label: '任务乙', status: 5 }],
      }
    })
    const { host } = mount(
      { type: 'tasks', name: 'tasks', checkApi: '/api/check', interval: 50, items: rows },
      undefined,
      { fetcher },
    )
    await flush()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect((fetcher.mock.calls[0][0] as any).url).toBe('/api/check')
    await vi.advanceTimersByTimeAsync(60)
    await flush()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(host.textContent).toContain('已完成')
    expect(host.textContent).toContain('完成')
    expect(host.querySelector('b')?.textContent).toBe('完成')
    expect(host.querySelector('[data-vamis-tasks] .label-danger')).toBeTruthy()
    await vi.advanceTimersByTimeAsync(300)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('submits submitApi, shows loading spinner and merges returned item', async () => {
    let resolveSubmit: ((value: unknown) => void) | undefined
    const fetcher = fetchSpy((api) => {
      if (api.url === '/api/submit') {
        return new Promise((resolve) => {
          resolveSubmit = resolve
        })
      }
      return { status: 0, data: [] }
    })
    const { host } = mount(
      {
        type: 'tasks',
        name: 'tasks',
        submitApi: '/api/submit',
        interval: 3000,
        items: [{ key: 'a', label: '任务甲', status: 1 }],
      },
      undefined,
      { fetcher },
    )
    await flush()
    fetcher.mockClear()
    clickText(host, '上线')
    await flush()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect((fetcher.mock.calls[0][0] as any).url).toBe('/api/submit')
    expect((fetcher.mock.calls[0][1] as any).key).toBe('a')
    expect(host.querySelector('.vamis-tasks__spinner')).toBeTruthy()
    expect(host.textContent).toContain('进行中')
    resolveSubmit?.({
      status: 0,
      data: { key: 'a', status: 4, remark: '上线完成' },
    })
    await flush(16)
    expect(host.textContent).toContain('已完成')
    expect(host.textContent).toContain('上线完成')
    expect(host.querySelector('.vamis-tasks__spinner')).toBeNull()
  })

  it('uses reSubmitApi for retry and shows failure status on error', async () => {
    const fetcher = fetchSpy((api) => {
      if (api.url === '/api/retry') return Promise.reject(new Error('boom'))
      return { status: 0, data: [] }
    })
    const alert = vi.fn()
    const { host } = mount(
      {
        type: 'tasks',
        name: 'tasks',
        submitApi: '/api/submit',
        reSubmitApi: '/api/retry',
        interval: 3000,
        items: [{ key: 'a', label: '任务甲', status: 5, remark: '上次失败' }],
      },
      undefined,
      { fetcher, alert },
    )
    await flush()
    fetcher.mockClear()
    clickText(host, '重试')
    await flush(16)
    expect((fetcher.mock.calls[0][0] as any).url).toBe('/api/retry')
    expect(host.textContent).toContain('boom')
    expect(host.textContent).toContain('出错')

    const missing = mount(
      { type: 'tasks', items: [{ key: 'x', label: 'X', status: 1 }] },
      undefined,
      { alert },
    )
    await flush()
    clickText(missing.host, '上线')
    await flush()
    expect(alert).toHaveBeenCalledWith('submitApi 没有配置')
  })

  it('shows checkApi error row', async () => {
    const fetcher = fetchSpy(() => Promise.reject(new Error('check failed')))
    const { host } = mount(
      { type: 'tasks', checkApi: '/api/check', items: [] },
      undefined,
      { fetcher },
    )
    await flush(16)
    expect(host.querySelector('.text-danger')?.textContent).toContain('check failed')
  })
})

describe('Wizard initApi / step api / submitApi / custom actions', () => {
  it('initApi sets step from response and populates fields; initFetch false skips', async () => {
    const fetcher = fetchSpy((api) => {
      if (api.url === '/init') return { status: 0, data: { step: 2, user: 'Ann' } }
      return { status: 0, data: {} }
    })
    const { host } = mount(
      {
        type: 'wizard',
        initApi: '/init',
        steps: [
          { title: '第一步', body: [{ type: 'input-text', name: 'website', label: '网址' }] },
          { title: 'Step 2', body: [{ type: 'input-text', name: 'user', label: '用户' }] },
          { title: 'Step 3', body: '最后' },
        ],
      },
      undefined,
      { fetcher },
    )
    await flush(16)
    expect((fetcher.mock.calls[0][0] as any).url).toBe('/init')
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('Step 2')
    const input = host.querySelector<HTMLInputElement>('input')!
    expect(input.value).toBe('Ann')

    const skip = fetchSpy(() => ({ status: 0, data: {} }))
    mount(
      {
        type: 'wizard',
        initApi: '/init',
        initFetch: false,
        steps: [{ title: '一', body: '一' }, { title: '二', body: '二' }],
      },
      undefined,
      { fetcher: skip },
    )
    await flush(16)
    expect(skip).not.toHaveBeenCalled()
  })

  it('validates current step, calls step.api and final api with events', async () => {
    const calls: Array<{ url: string; data: any }> = []
    const notify = vi.fn()
    const fetcher = fetchSpy((api, data) => {
      calls.push({ url: api.url, data })
      if (api.url === '/step1') return { status: 0, data: { step: 2 } }
      if (api.url === '/final') return { status: 0, data: { done: true } }
      return { status: 0, data: {} }
    })
    const { host } = mount(
      {
        type: 'wizard',
        api: '/final',
        onEvent: {
          stepChange: { actions: [{ actionType: 'toast', args: { msg: 'step ${event.data.step}' } }] },
          stepSubmitSucc: { actions: [{ actionType: 'toast', args: { msg: 'step-succ' } }] },
          finished: { actions: [{ actionType: 'toast', args: { msg: 'finished ${event.data.website}' } }] },
          submitSucc: { actions: [{ actionType: 'toast', args: { msg: 'submit-succ' } }] },
        },
        steps: [
          {
            title: '第一步',
            api: '/step1',
            body: [{ type: 'input-text', name: 'website', label: '网址', required: true }],
          },
          { title: 'Step 2', body: '第二步内容' },
          { title: 'Step 3', body: [{ type: 'input-text', name: 'email', label: '邮箱' }] },
        ],
      },
      undefined,
      { fetcher, notify },
    )
    await flush(16)
    // required 校验拦住下一步（step.api 使按钮文案为「保存并下一步」）
    clickText(host, '保存并下一步')
    await flush(16)
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('第一步')
    expect(calls.some((c) => c.url === '/step1')).toBe(false)
    const input = host.querySelector<HTMLInputElement>('input')!
    setInput(input, 'vamis.dev')
    await flush()
    clickText(host, '保存并下一步')
    await flush(24)
    expect(calls.some((c) => c.url === '/step1')).toBe(true)
    expect(calls.find((c) => c.url === '/step1')!.data.website).toBe('vamis.dev')
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('Step 2')
    expect(notify.mock.calls.some((c) => String(c[1]).includes('step-succ'))).toBe(true)

    clickText(host, '下一步')
    await flush(16)
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('Step 3')
    clickText(host, '完成')
    await flush(24)
    expect(calls.some((c) => c.url === '/final')).toBe(true)
    expect(calls.find((c) => c.url === '/final')!.data.website).toBe('vamis.dev')
    expect(notify.mock.calls.some((c) => String(c[1]).includes('finished vamis.dev'))).toBe(true)
    expect(notify.mock.calls.some((c) => String(c[1]).includes('submit-succ'))).toBe(true)
    expect(notify.mock.calls.some((c) => String(c[1]).includes('step 2'))).toBe(true)
  })

  it('wires custom actions next / prev / goto-step and disable prev on first step', async () => {
    const fetcher = fetchSpy(() => ({ status: 0, data: {} }))
    const { host } = mount(
      {
        type: 'wizard',
        steps: [
          {
            title: '第一步',
            body: [{ type: 'input-text', name: 'website', label: '网址', required: true }],
            actions: [
              { type: 'button', label: 'Prev', actionType: 'prev', disabledOn: '${currentStep === 1}' },
              { type: 'button', label: 'Next', actionType: 'next' },
            ],
          },
          {
            title: 'Step 2',
            body: '第二步',
            actions: [
              { type: 'button', label: 'Prev', actionType: 'prev' },
              { type: 'button', label: 'Go3', actionType: 'goto-step', args: { step: 3 } },
            ],
          },
          { title: 'Step 3', body: '最后', actions: [] },
        ],
      },
      undefined,
      { fetcher },
    )
    await flush(16)
    const prev = [...host.querySelectorAll<HTMLElement>('button, a')].find(
      (el) => el.textContent?.trim() === 'Prev',
    )!
    expect(prev.hasAttribute('disabled')).toBe(true)
    // required 未填：Next 不切步
    clickText(host, 'Next')
    await flush(16)
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('第一步')
    setInput(host.querySelector<HTMLInputElement>('input')!, 'x')
    await flush()
    clickText(host, 'Next')
    await flush(24)
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('Step 2')
    clickText(host, 'Go3')
    await flush(24)
    expect(host.querySelector('.vamis-steps__item.is-process')?.textContent).toContain('Step 3')
    // actions: [] → 不画默认按钮
    expect(host.querySelectorAll('button, a').length).toBe(0)
  })
})

describe('WebComponent host lifecycle and custom events', () => {
  it('passes props before connectedCallback, writes custom events back and cleans up', async () => {
    const connectedAttrs: string[] = []
    let disconnected = 0
    if (!customElements.get('vamis-test-probe')) {
      class ProbeEl extends HTMLElement {
        connectedCallback() {
          connectedAttrs.push(`${this.getAttribute('prefix') || ''}:${this.getAttribute('flag') || ''}`)
          ;(globalThis as any).__probeConnect = ((globalThis as any).__probeConnect || 0) + 1
        }
        disconnectedCallback() {
          disconnected += 1
          ;(globalThis as any).__probeDisconnect = ((globalThis as any).__probeDisconnect || 0) + 1
        }
      }
      customElements.define('vamis-test-probe', ProbeEl)
    }
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'container',
        body: [
          {
            type: 'web-component',
            tag: 'vamis-test-probe',
            name: 'probe',
            props: { prefix: '${text}', flag: true, off: false },
            onEvent: {
              ping: { actions: [{ actionType: 'toast', args: { msg: 'ping ${event.data.value}' } }] },
            },
            body: { type: 'tpl', tpl: 'child' },
          },
          { type: 'tpl', tpl: 'v=${probe}', class: 'probe-out' },
        ],
      },
      { text: 'hello' },
      { notify },
    )
    await flush(16)
    expect(connectedAttrs[0]).toBe('hello:')
    const el = host.querySelector('vamis-test-probe') as HTMLElement
    expect(el.getAttribute('prefix')).toBe('hello')
    expect(el.getAttribute('flag')).toBe('')
    expect(el.hasAttribute('off')).toBe(false)
    expect(el.textContent).toContain('child')

    el.dispatchEvent(new CustomEvent('ping', { detail: { value: 'hi' } }))
    await flush(16)
    expect(notify.mock.calls.some((call) => String(call[1]).includes('ping hi'))).toBe(true)

    el.dispatchEvent(new CustomEvent('change', { detail: { value: 'world' } }))
    await flush(16)
    await waitFor(() => host.textContent!.includes('v=world'))

    scoped.unmount()
    mounts.pop()
    expect(disconnected).toBe(1)
    expect((globalThis as any).__probeDisconnect).toBe(1)
  })
})

describe('Amis embed live editing and invalid JSON diagnostics', () => {
  it('re-renders when same-name field updates', async () => {
    const { host } = mount(
      {
        type: 'form',
        body: [
          { type: 'input-text', name: 'vamis', label: '配置' },
          { type: 'vamis', name: 'vamis' },
        ],
      },
      { vamis: '{"type":"tpl","tpl":"one"}' },
    )
    await flush(16)
    expect(host.textContent).toContain('one')
    const input = host.querySelector<HTMLInputElement>('input')!
    setInput(input, '{"type":"tpl","tpl":"two"}')
    // Form 输入默认 250ms lazy 提交
    await waitFor(() => host.textContent!.includes('two'))
    expect(host.textContent).not.toContain('one')
  })

  it('reports invalid JSON through console.warn and env.onDiagnostic', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const diagnostics: any[] = []
    const { host } = mount(
      { type: 'vamis', name: 'vamis', value: '{not json' },
      undefined,
      { onDiagnostic: (d) => diagnostics.push(d) },
    )
    await flush(16)
    expect(host.textContent?.trim()).toBe('')
    expect(warn.mock.calls.some((c) => c[0] === 'amis value must be json string')).toBe(true)
    expect(
      diagnostics.some(
        (d) => d.type === 'renderer' && String(d.message).includes('JSON') && d.path === 'vamis',
      ),
    ).toBe(true)
  })
})
