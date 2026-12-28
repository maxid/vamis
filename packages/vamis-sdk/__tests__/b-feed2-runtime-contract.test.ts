// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface CapturedEvent {
  type: string
  native?: string
  data: Record<string, any>
  hasContext: boolean
}

const captured: CapturedEvent[] = []

registerAction('bFeed2Capture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    type: event.type,
    native: event.context?.nativeEvent?.type,
    data: { ...((event.data || {}) as Record<string, any>) },
    hasContext: Boolean(event.context && Object.keys(event.context).length > 0),
  })
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

beforeEach(() => {
  captured.length = 0
})

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  captured.length = 0
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: {
    data?: Record<string, unknown>
    locale?: string
    notify?: (level: string, msg: string, conf?: Record<string, unknown>) => void
    alert?: (msg: string, title?: string) => void
    fetcher?: (api: any, data?: any) => unknown
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const env: Record<string, unknown> = {}
  if (options.notify) env.notify = options.notify
  if (options.alert) env.alert = options.alert
  if (options.fetcher) env.fetcher = options.fetcher
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

const HOST = ['click', 'mouseenter', 'mouseleave']
const captureEvents = (names: string[]) =>
  Object.fromEntries(names.map((name) => [name, { actions: [{ actionType: 'bFeed2Capture' }] }]))

function wrapperOf(el: Element): Element {
  return el.closest('.vamis-node') || el
}

describe('B-Feed2 runtime contract: Audio', () => {
  it('renders source/playback/controls arrays and dispatches host mouse events once', async () => {
    const { host } = mount({
      type: 'page',
      data: { audioFile: '/demo.mp3' },
      body: [
        {
          type: 'audio',
          src: '${audioFile}',
          autoPlay: false,
          loop: true,
          inline: false,
          rates: [1, 1.5, 2],
          controls: ['play', 'time', 'process', 'volume', 'rates'],
          progressInterval: 250,
          className: 'feed2-audio-root',
          onEvent: captureEvents(HOST),
        },
        { type: 'audio', id: 'feed2-audio-empty-controls', controls: [], inline: true },
      ],
    })
    await flush()
    const root = host.querySelector<HTMLElement>('.vamis-audio')!
    expect(root).toBeTruthy()
    expect(root.classList.contains('vamis-audio--inline')).toBe(false)
    expect(root.classList.contains('feed2-audio-root')).toBe(true)
    const audio = root.querySelector<HTMLAudioElement>('audio')!
    expect(audio.getAttribute('src')).toBe('/demo.mp3')
    expect(audio.hasAttribute('loop')).toBe(true)
    expect(audio.hasAttribute('autoplay')).toBe(false)
    const controlClasses = [...root.querySelectorAll('.vamis-audio__controls > *')].map(
      (node) => node.className,
    )
    expect(controlClasses).toEqual([
      'vamis-audio__play',
      'vamis-audio__times',
      'vamis-audio__process',
      'vamis-audio__volume',
      'vamis-audio__rates',
    ])
    root.querySelector<HTMLElement>('.vamis-audio__rates')!.click()
    await flush()
    const rates = [...root.querySelectorAll<HTMLElement>('.vamis-audio__rate-item')]
    expect(rates.map((node) => node.textContent?.trim())).toEqual(['x1.0', 'x1.5', 'x2.0'])
    rates[1].click()
    await flush()
    expect(root.querySelector('.vamis-audio__rates')?.textContent?.trim()).toBe('x1.5')

    const empty = host.querySelector<HTMLElement>('#feed2-audio-empty-controls .vamis-audio')!
    expect(empty.classList.contains('vamis-audio--inline')).toBe(true)
    expect(empty.querySelector('.vamis-audio__controls')?.children.length).toBe(0)

    captured.length = 0
    const wrapper = wrapperOf(root)
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(captured.map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])
    expect(captured.every((item) => item.hasContext)).toBe(true)
  })
})

describe('B-Feed2 runtime contract: Tasks', () => {
  it('renders items/labels/status maps, uses custom APIs and buttons, and dispatches host mouse events once', async () => {
    const fetcher = vi.fn(async (api: any, _data?: any) => {
      if (api.url === '/api/submit') return { status: 0, data: { key: 'a', status: 4, remark: '已提交' } }
      if (api.url === '/api/retry') return { status: 0, data: { key: 'b', status: 4, remark: '重试完成' } }
      return { status: 0, data: [] }
    })
    const { host } = mount(
      {
        type: 'page',
        data: {
          taskRows: [
            { key: 'a', label: '任务甲', status: 1, remark: '待提交' },
            { key: 'b', label: '任务乙', status: 5, remark: '上次失败' },
          ],
        },
        body: {
          type: 'tasks',
          name: 'taskRows',
          taskNameLabel: '任务名',
          operationLabel: '操作项',
          statusLabel: '状态项',
          remarkLabel: '备注项',
          btnText: '启动',
          retryBtnText: '再来一次',
          statusTextMap: ['待办', '就绪', '运行中', '失败', '完成', '重试失败'],
          statusLabelMap: ['label-warning', 'label-info', 'label-info', 'label-danger', 'label-success', 'label-danger'],
          tableClassName: 'feed2-table',
          btnClassName: 'feed2-btn',
          retryBtnClassName: 'feed2-retry-btn',
          submitApi: '/api/submit',
          reSubmitApi: '/api/retry',
          interval: 3000,
          onEvent: captureEvents(HOST),
        },
      },
      { fetcher },
    )
    await flush(16)
    const table = host.querySelector<HTMLElement>('.vamis-tasks')!
    expect(table).toBeTruthy()
    const headers = [...table.querySelectorAll<HTMLElement>('thead th')].map((node) => node.textContent?.trim())
    expect(headers).toEqual(['任务名', '操作项', '状态项', '备注项'])
    expect(table.textContent).toContain('任务甲')
    expect(table.textContent).toContain('任务乙')
    expect(table.textContent).toContain('就绪')
    expect(table.textContent).toContain('上次失败')
    expect(table.querySelector('.vamis-tasks__remark')?.textContent).toContain('待提交')
    expect(table.querySelector('table')?.classList.contains('feed2-table')).toBe(true)
    const submitButton = [...table.querySelectorAll<HTMLButtonElement>('button')].find(
      (node) => node.textContent?.trim() === '启动',
    )!
    expect(submitButton).toBeTruthy()
    expect(submitButton.classList.contains('feed2-btn')).toBe(true)
    const retryButton = [...table.querySelectorAll<HTMLButtonElement>('button')].find(
      (node) => node.textContent?.trim() === '再来一次',
    )!
    expect(retryButton).toBeTruthy()
    expect(retryButton.classList.contains('feed2-retry-btn')).toBe(true)
    expect(table.querySelector('.label-danger')?.textContent?.trim()).toBe('重试失败')

    submitButton.click()
    await flush(16)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect((fetcher.mock.calls[0][0] as any).url).toBe('/api/submit')
    expect((fetcher.mock.calls[0][1] as any).key).toBe('a')
    expect(table.textContent).toContain('已提交')
    expect(table.querySelector('.label-success')?.textContent?.trim()).toBe('完成')

    const remainingRetry = [...table.querySelectorAll<HTMLButtonElement>('button')].find(
      (node) => node.textContent?.trim() === '再来一次',
    )!
    remainingRetry.click()
    await flush(16)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect((fetcher.mock.calls[1][0] as any).url).toBe('/api/retry')
    expect((fetcher.mock.calls[1][1] as any).key).toBe('b')
    expect(table.textContent).toContain('重试完成')

    captured.length = 0
    const wrapper = wrapperOf(table)
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(captured.map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])
  })
})

describe('B-Feed2 runtime contract: WebComponent', () => {
  it('passes tag/props/body, bridges change/custom DOM events and dispatches host mouse events once', async () => {
    class Feed2ProbeElement extends HTMLElement {
      connectedPrefix = ''
      connectedCallback() {
        this.connectedPrefix = this.getAttribute('prefix') || ''
      }
    }
    if (!customElements.get('vamis-feed2-probe')) {
      customElements.define('vamis-feed2-probe', Feed2ProbeElement)
    }
    const { host } = mount({
      type: 'page',
      data: { labelBase: 'HELLO' },
      body: [
        {
          type: 'web-component',
          tag: 'vamis-feed2-probe',
          props: { prefix: '${labelBase}', 'data-count': 3, disabled: false, open: true },
          body: [{ type: 'tpl', tpl: '子节点内容' }],
          name: 'probeValue',
          onEvent: captureEvents([...HOST, 'change', 'custom-ping']),
        },
        { type: 'tpl', id: 'feed2-wc-out', tpl: '值=${probeValue}' },
      ],
    })
    await flush()
    const probe = host.querySelector<HTMLElement & { connectedPrefix?: string }>('vamis-feed2-probe')!
    expect(probe).toBeTruthy()
    expect(probe.getAttribute('prefix')).toBe('HELLO')
    expect(probe.getAttribute('data-count')).toBe('3')
    expect(probe.hasAttribute('open')).toBe(true)
    expect(probe.getAttribute('open')).toBe('')
    expect(probe.hasAttribute('disabled')).toBe(false)
    expect(probe.connectedPrefix).toBe('HELLO')
    expect(probe.textContent).toContain('子节点内容')
    expect(host.querySelector('#feed2-wc-out')?.textContent).toContain('值=')

    captured.length = 0
    probe.dispatchEvent(new CustomEvent('change', { detail: { value: 'next' } }))
    await flush(16)
    expect(captured).toHaveLength(1)
    expect(captured[0].type).toBe('change')
    expect(captured[0].native).toBe('change')
    expect(captured[0].data.value).toBe('next')
    expect(captured[0].hasContext).toBe(true)
    expect(host.querySelector('#feed2-wc-out')?.textContent).toContain('值=next')

    captured.length = 0
    probe.dispatchEvent(new CustomEvent('custom-ping', { detail: { foo: 'bar' } }))
    await flush()
    expect(captured).toHaveLength(1)
    expect(captured[0].type).toBe('custom-ping')
    expect(captured[0].native).toBe('custom-ping')
    expect(captured[0].data.foo).toBe('bar')

    captured.length = 0
    const wrapper = wrapperOf(probe)
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    probe.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(captured.map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])
  })
})

describe('B-Feed2 runtime contract: VamisEmbed and the amis alias', () => {
  it('renders value/name/defaultValue/schema/body precedence, props override and host events for vamis and amis', async () => {
    const { host } = mount({
      type: 'page',
      data: {
        embedSchema: { type: 'tpl', tpl: '数据内嵌' },
      },
      body: [
        {
          type: 'vamis',
          id: 'feed2-vamis-value',
          value: { type: 'tpl', tpl: '对象内嵌' },
          name: 'embedSchema',
          defaultValue: { type: 'tpl', tpl: '默认后备' },
          schema: { type: 'tpl', tpl: 'schema后备' },
          body: { type: 'tpl', tpl: 'body后备' },
          props: { tpl: '被覆盖' },
          onEvent: captureEvents(HOST),
        },
        { type: 'vamis', id: 'feed2-vamis-name', name: 'embedSchema' },
        {
          type: 'amis',
          id: 'feed2-amis-alias',
          value: '{"type":"tpl","tpl":"字符串内嵌"}',
          onEvent: captureEvents(HOST),
        },
        {
          type: 'vamis',
          id: 'feed2-vamis-default',
          name: 'missingPath',
          defaultValue: { type: 'tpl', tpl: '默认内嵌' },
        },
        {
          type: 'vamis',
          id: 'feed2-vamis-schema',
          name: 'missingPath2',
          schema: { type: 'tpl', tpl: 'schema后备' },
        },
        { type: 'vamis', id: 'feed2-vamis-body', body: { type: 'tpl', tpl: 'body后备' } },
      ],
    })
    await flush()
    const text = (id: string) => host.querySelector(id)?.textContent || ''
    expect(text('#feed2-vamis-value')).toContain('被覆盖')
    expect(text('#feed2-vamis-value')).not.toContain('对象内嵌')
    expect(text('#feed2-vamis-name')).toContain('数据内嵌')
    expect(text('#feed2-amis-alias')).toContain('字符串内嵌')
    expect(text('#feed2-vamis-default')).toContain('默认内嵌')
    expect(text('#feed2-vamis-schema')).toContain('schema后备')
    expect(text('#feed2-vamis-body')).toContain('body后备')

    for (const id of ['#feed2-vamis-value', '#feed2-amis-alias']) {
      captured.length = 0
      const wrapper = host.querySelector(id)!
      wrapper.dispatchEvent(new MouseEvent('mouseenter'))
      wrapper.dispatchEvent(new MouseEvent('mouseleave'))
      wrapper.dispatchEvent(new MouseEvent('click'))
      await flush()
      expect(captured.map((item) => [item.type, item.native]), id).toEqual([
        ['mouseenter', 'mouseenter'],
        ['mouseleave', 'mouseleave'],
        ['click', 'click'],
      ])
    }
  })
})

describe('B-Feed2 runtime style boundary', () => {
  it('applies generic className/style on the node wrapper and ignores unknown themeCss/wrapperCustomStyle', async () => {
    const style = { color: 'rgb(18, 52, 86)' }
    const common = {
      className: 'feed2-common-cls',
      style,
      themeCss: { fakeFeed2Theme: { color: 'rgb(255, 0, 0)' } },
      wrapperCustomStyle: { '.fake-feed2': { color: 'rgb(0, 255, 0)' } },
    }
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'audio', id: 'feed2-style-audio', src: '/a.mp3', ...common },
        {
          type: 'tasks',
          id: 'feed2-style-tasks',
          items: [{ key: 'a', label: '任务', status: 4 }],
          ...common,
        },
        { type: 'web-component', id: 'feed2-style-wc', tag: 'div', body: [{ type: 'tpl', tpl: '内容' }], ...common },
        {
          type: 'vamis',
          id: 'feed2-style-vamis',
          value: { type: 'tpl', tpl: '内嵌' },
          ...common,
        },
        {
          type: 'amis',
          id: 'feed2-style-amis',
          value: { type: 'tpl', tpl: '别名' },
          ...common,
        },
      ],
    })
    await flush()
    for (const id of [
      '#feed2-style-audio',
      '#feed2-style-tasks',
      '#feed2-style-wc',
      '#feed2-style-vamis',
      '#feed2-style-amis',
    ]) {
      const wrapper = host.querySelector<HTMLElement>(id)!
      expect(wrapper.classList.contains('feed2-common-cls'), id).toBe(true)
      expect(wrapper.style.color, id).toBe('rgb(18, 52, 86)')
      const all = [wrapper, ...wrapper.querySelectorAll<HTMLElement>('*')].map((node) => node.className || '')
      expect(all.some((name) => String(name).includes('wrapperCustomStyle-feed2')), id).toBe(false)
    }
    const styleTexts = [...document.querySelectorAll('style')].map((node) => node.textContent || '').join('\n')
    expect(styleTexts).not.toContain('fakeFeed2Theme')
    expect(styleTexts).not.toContain('.fake-feed2')
  })
})
