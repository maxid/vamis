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

registerAction('bFeed1Capture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    type: event.type,
    native: event.context?.nativeEvent?.type,
    data: { ...((event.data || {}) as Record<string, any>) },
    hasContext: Boolean(event.context && Object.keys(event.context).length > 0),
  })
})

registerAction('bFeed1Prevent', (_action, ctx) => {
  ctx.event?.preventDefault()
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
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const env = options.notify ? { notify: options.notify } : {}
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    env,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

const HOST = ['click', 'mouseenter', 'mouseleave']
const captureEvents = (names: string[]) =>
  Object.fromEntries(names.map((name) => [name, { actions: [{ actionType: 'bFeed1Capture' }] }]))

function wrapperOf(el: Element): Element {
  return el.closest('.vamis-node') || el
}

function clickButtonByText(host: HTMLElement, text: string) {
  const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((node) =>
    node.textContent?.includes(text),
  )
  if (!button) throw new Error(`Button not found: ${text}`)
  button.click()
}

describe('B-Feed1 runtime contract: Alert', () => {
  it('renders properties, dispatches close payload once, honors prevented and keeps host mouse events', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { user: 'Alice' },
        body: [
          {
            type: 'alert',
            level: 'warning',
            title: '${user}',
            body: '正文内容',
            data: { user: 'Local' },
            showIcon: true,
            icon: 'fa fa-bell',
            iconClassName: 'feed-alert-icon',
            showCloseButton: true,
            closeButtonClassName: 'feed-alert-close',
            actions: [{ type: 'button', label: '操作按钮' }],
            onEvent: {
              ...captureEvents(HOST),
              close: { actions: [{ actionType: 'bFeed1Prevent' }, { actionType: 'bFeed1Capture' }] },
            },
          },
          {
            type: 'alert',
            id: 'feed-alert-plain',
            body: '可关闭内容',
            showCloseButton: true,
            onEvent: { close: { actions: [{ actionType: 'bFeed1Capture' }] } },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const alert = host.querySelector<HTMLElement>('.vamis-alert')!
    expect(alert).toBeTruthy()
    expect(alert.getAttribute('data-variant')).toBe('warning')
    expect(alert.querySelector('.vamis-alert__content')?.textContent).toContain('Local')
    expect(alert.querySelector('.vamis-alert__content')?.textContent).toContain('正文内容')
    expect(alert.querySelector('.vamis-alert__icon')?.querySelector('.feed-alert-icon')).toBeTruthy()
    expect(alert.querySelector('.vamis-alert__actions')?.textContent).toContain('操作按钮')
    const closeButton = alert.querySelector<HTMLButtonElement>('.vamis-alert__close.feed-alert-close')!
    expect(closeButton).toBeTruthy()
    expect(closeButton.getAttribute('aria-label')).toBe('关闭提示')

    const wrapper = wrapperOf(alert)
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(captured.map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])

    captured.length = 0
    closeButton.click()
    await flush()
    expect(captured).toHaveLength(1)
    expect(captured[0].type).toBe('close')
    expect(captured[0].native).toBeUndefined()
    expect(captured[0].hasContext).toBe(false)
    expect(captured[0].data.user).toBe('Alice')
    expect(host.querySelector('.vamis-alert')).toBeTruthy()

    captured.length = 0
    host.querySelectorAll<HTMLButtonElement>('.vamis-alert__close')[1]!.click()
    await flush()
    expect(host.querySelectorAll('.vamis-alert')).toHaveLength(1)
    expect(captured.map((item) => item.type)).toEqual(['close'])
  })
})

describe('B-Feed1 runtime contract: Spinner', () => {
  it('renders show/size/overlay/tip/placement/classes/body and host mouse events once', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { busy: true },
        body: {
          type: 'spinner',
          show: true,
          showOn: 'this.busy',
          size: 'lg',
          tip: '加载中',
          tipPlacement: 'right',
          overlay: true,
          spinnerClassName: 'feed-spin-icon',
          spinnerWrapClassName: 'feed-spin-wrap',
          body: [{ type: 'tpl', tpl: '包裹内容' }],
          onEvent: captureEvents(HOST),
        },
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const wrap = host.querySelector<HTMLElement>('.vamis-spinner-wrap.feed-spin-wrap')!
    expect(wrap).toBeTruthy()
    expect(wrap.textContent).toContain('包裹内容')
    const spinner = wrap.querySelector<HTMLElement>('.vamis-spinner')!
    expect(spinner).toBeTruthy()
    expect(spinner.classList.contains('vamis-spinner--right')).toBe(true)
    expect(spinner.querySelector('.vamis-spinner__icon--lg.feed-spin-icon')).toBeTruthy()
    expect(spinner.querySelector('.vamis-spinner__tip')?.textContent).toBe('加载中')
    expect(wrap.querySelector('.vamis-spinner__overlay')).toBeTruthy()

    const wrapper = wrapperOf(wrap)
    wrapper.dispatchEvent(new MouseEvent('click'))
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(captured.map((item) => [item.type, item.native])).toEqual([
      ['click', 'click'],
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
    ])

    const hidden = mount({ type: 'spinner', show: false }, { locale: 'zh-CN' })
    await flush()
    expect(hidden.host.querySelector('.vamis-spinner')).toBeNull()
    const condition = mount(
      { type: 'spinner', show: true, showOn: 'this.busy' },
      { data: { busy: false }, locale: 'zh-CN' },
    )
    await flush()
    expect(condition.host.querySelector('.vamis-spinner')).toBeNull()
  })
})

describe('B-Feed1 runtime contract: Avatar and BadgeHost', () => {
  it('renders view priority, size/shape/fit/alt/draggable/crossOrigin and host events once', async () => {
    const { host } = mount(
      {
        type: 'avatar',
        src: '/a.png',
        text: 'AB',
        icon: 'fa fa-user',
        size: 60,
        shape: 'rounded',
        fit: 'contain',
        gap: 2,
        alt: '头像描述',
        draggable: true,
        crossOrigin: 'use-credentials',
        onEvent: captureEvents(HOST),
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const frame = host.querySelector<HTMLElement>('[data-vamis-avatar]')!
    expect(frame).toBeTruthy()
    expect(frame.style.width).toBe('60px')
    expect(frame.style.height).toBe('60px')
    expect(frame.style.borderRadius).toBe('10%')
    const img = frame.querySelector<HTMLImageElement>('img')!
    expect(img.getAttribute('src')).toBe('/a.png')
    expect(img.getAttribute('alt')).toBe('头像描述')
    expect(img.getAttribute('draggable')).toBe('true')
    expect(img.getAttribute('crossorigin')).toBe('use-credentials')
    expect(img.style.objectFit).toBe('contain')
    expect(frame.querySelector('span')?.textContent).toBeUndefined()

    const wrapper = wrapperOf(frame)
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(captured.map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])

    const textOnly = mount({ type: 'avatar', text: 'AB', shape: 'square', size: 'small' }, { locale: 'zh-CN' })
    await flush()
    const textFrame = textOnly.host.querySelector<HTMLElement>('[data-vamis-avatar]')!
    expect(textFrame.querySelector('img')).toBeNull()
    expect(textFrame.textContent).toContain('AB')
    expect(textFrame.style.width).toBe('32px')
    expect(textFrame.style.borderRadius).toBe('0px')

    const iconOnly = mount({ type: 'avatar' }, { locale: 'zh-CN' })
    await flush()
    const icon = iconOnly.host.querySelector<HTMLElement>('[data-vamis-avatar] i')!
    expect(icon.className).toContain('fa fa-user')
    expect(iconOnly.host.querySelector<HTMLElement>('[data-vamis-avatar]')!.style.width).toBe('40px')
  })

  it('renders BadgeHost text/overflow/level/position/offset/animation/style/value and visibility', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'avatar',
            id: 'badge-a',
            text: 'A',
            badge: {
              mode: 'text',
              text: 9,
              overflowCount: 5,
              level: 'success',
              position: 'top-left',
              offset: [4, 5],
              className: 'feed-badge-cls',
              style: { background: 'rgb(1, 2, 3)' },
            },
          },
          {
            type: 'avatar',
            id: 'badge-b',
            text: 'B',
            badge: { mode: 'dot', animation: true },
          },
          {
            type: 'avatar',
            id: 'badge-c',
            text: 'C',
            badge: { mode: 'ribbon', text: 'HOT', position: 'bottom-right' },
          },
          {
            type: 'avatar',
            id: 'badge-d',
            text: 'D',
            badge: { mode: 'text', value: 'v', visibleOn: 'this.hidden' },
          },
          {
            type: 'avatar',
            id: 'badge-e',
            text: 'E',
            badge: { mode: 'text', text: 0 },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const hostA = host.querySelector<HTMLElement>('#badge-a [data-vamis-badge-host]')!
    expect(hostA).toBeTruthy()
    const mark = hostA.querySelector<HTMLElement>('.vamis-badge.feed-badge-cls .vamis-badge__text')!
    expect(mark).toBeTruthy()
    expect(mark.textContent?.trim()).toBe('5+')
    expect(mark.classList.contains('vamis-badge--success')).toBe(true)
    expect(mark.classList.contains('vamis-badge--top-left')).toBe(true)
    expect(mark.style.background).toBe('rgb(1, 2, 3)')
    expect(mark.style.transform).toContain('calc(50% + 4px)')
    expect(mark.style.transform).toContain('calc(-50% + 5px)')

    const dot = host.querySelector<HTMLElement>('#badge-b [data-vamis-badge-host]')!
    expect(dot.querySelector('.vamis-badge__dot')).toBeTruthy()
    expect(dot.querySelector('.vamis-badge__anim')).toBeTruthy()
    const ribbon = host.querySelector<HTMLElement>('#badge-c [data-vamis-badge-host]')!
    expect(ribbon.querySelector('.vamis-badge__ribbon-out')).toBeTruthy()
    expect(ribbon.querySelector('.vamis-badge__ribbon')?.textContent?.trim()).toBe('HOT')
    expect(host.querySelector<HTMLElement>('#badge-d .vamis-badge__text')).toBeNull()
    const visibleValue = mount(
      { type: 'avatar', text: 'V', badge: { mode: 'text', value: '别名', visibleOn: '1 == 1' } },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(visibleValue.host.querySelector('.vamis-badge__text')?.textContent?.trim()).toBe('别名')
    expect(host.querySelector<HTMLElement>('#badge-e .vamis-badge__text')).toBeNull()
  })
})

describe('B-Feed1 runtime contract: Toast host and action', () => {
  it('renders toast items through ToastHost with level/position/title/body/html/closeButton/showIcon', async () => {
    mount(
      {
        type: 'page',
        body: {
          type: 'button',
          label: '提示按钮',
          actionType: 'toast',
          toast: {
            items: [
              {
                title: '标题1',
                body: '<strong>内容1</strong>',
                level: 'success',
                position: 'top-left',
                closeButton: true,
              },
              { message: '内容2', level: 'warning', position: 'bottom-right', showIcon: false },
            ],
            position: 'top-center',
            timeout: 9000,
            closeButton: false,
            showIcon: true,
            allowHtml: true,
            level: 'info',
          },
        },
      },
      { locale: 'zh-CN' },
    )
    await flush()
    clickButtonByText(document.body, '提示按钮')
    await flush(16)
    const layer = document.querySelector<HTMLElement>('[data-vamis-toast="host"]')!
    expect(layer).toBeTruthy()
    const topLeft = layer.querySelector<HTMLElement>('.vamis-toast-wrap[data-position="top-left"]')!
    expect(topLeft).toBeTruthy()
    const success = topLeft.querySelector<HTMLElement>('.vamis-toast--success')!
    expect(success).toBeTruthy()
    expect(success.querySelector('.vamis-toast__title')?.textContent).toContain('标题1')
    expect(success.querySelector('.vamis-toast__body strong')?.textContent).toBe('内容1')
    expect(success.querySelector('.vamis-toast__close')).toBeTruthy()
    const bottomRight = layer.querySelector<HTMLElement>('.vamis-toast-wrap[data-position="bottom-right"]')!
    expect(bottomRight.querySelector('.vamis-toast--warning')).toBeTruthy()
    expect(bottomRight.querySelector('.vamis-toast__icon')).toBeNull()
    expect(bottomRight.querySelector('.vamis-toast__body')?.textContent).toContain('内容2')
  })

  it('supports msg/msgType/title/body aliases, allowHtml false, and action top-level level', async () => {
    mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            id: 'toast-msg',
            label: '消息别名',
            actionType: 'toast',
            toast: { msg: '来自msg', level: 'error' },
          },
          {
            type: 'button',
            id: 'toast-plain',
            label: '纯文本',
            actionType: 'toast',
            toast: { items: [{ title: '普通标题', body: '<b>纯文本</b>', allowHtml: false, level: 'info' }] },
          },
          {
            type: 'button',
            id: 'toast-message',
            label: '消息兼容',
            actionType: 'toast',
            toast: { items: [{ message: '来自message', msgType: 'error', showIcon: false }] },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    clickButtonByText(document.body, '消息别名')
    await flush(16)
    const errorToast = document.querySelector<HTMLElement>('.vamis-toast--error')!
    expect(errorToast).toBeTruthy()
    expect(errorToast.querySelector('.vamis-toast__body')?.textContent?.trim()).toBe('来自msg')

    clickButtonByText(document.body, '纯文本')
    await flush(16)
    const plain = Array.from(document.querySelectorAll<HTMLElement>('.vamis-toast')).find(
      (node) => node.querySelector('.vamis-toast__title')?.textContent?.includes('普通标题'),
    )!
    expect(plain).toBeTruthy()
    expect(plain.querySelector('.vamis-toast__body')?.textContent?.trim()).toBe('<b>纯文本</b>')
    expect(plain.querySelector('.vamis-toast__body b')).toBeNull()
    expect(plain.querySelector('.vamis-toast__body .vamis-html')).toBeNull()

    clickButtonByText(document.body, '消息兼容')
    await flush(16)
    const itemError = Array.from(document.querySelectorAll<HTMLElement>('.vamis-toast--error')).find(
      (node) => node.querySelector('.vamis-toast__body')?.textContent?.includes('来自message'),
    )!
    expect(itemError).toBeTruthy()
  })
})

describe('B-Feed1 style boundary in runtime DOM', () => {
  it('uses generic className/style on host nodes and never injects unknown themeCss/wrapperCustomStyle for renderers or hosts', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'alert',
            id: 'style-alert',
            body: '样式提示',
            className: 'feed-alert-outer',
            style: { color: 'rgb(18, 52, 86)' },
            themeCss: { fakeAlertTheme: { color: 'red' } },
            wrapperCustomStyle: { '.fake-alert-wrap': { letterSpacing: '4px' } },
          },
          {
            type: 'spinner',
            id: 'style-spinner',
            show: true,
            className: 'feed-spinner-outer',
            style: { color: 'rgb(18, 52, 86)' },
            themeCss: { fakeSpinnerTheme: { color: 'red' } },
          },
          {
            type: 'avatar',
            id: 'style-avatar',
            text: 'ST',
            className: 'feed-avatar-outer',
            style: { color: 'rgb(18, 52, 86)' },
            themeCss: { fakeAvatarTheme: { color: 'red' } },
            badge: { mode: 'text', text: '2', style: { color: 'rgb(7, 8, 9)' } },
          },
          {
            type: 'button',
            id: 'style-toast-btn',
            label: '样式按钮',
            actionType: 'toast',
            className: 'feed-toast-outer',
            style: { color: 'rgb(18, 52, 86)' },
            themeCss: { fakeToastTheme: { color: 'red' } },
            toast: { msg: '样式提示' },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    for (const [id, cls] of [
      ['style-alert', 'feed-alert-outer'],
      ['style-spinner', 'feed-spinner-outer'],
      ['style-avatar', 'feed-avatar-outer'],
      ['style-toast-btn', 'feed-toast-outer'],
    ] as const) {
      const wrapper = host.querySelector<HTMLElement>(`#${id}`)?.closest<HTMLElement>('.vamis-node')
      expect(wrapper, `${id} wrapper`).toBeTruthy()
      expect(wrapper!.classList.contains(cls), `${id} className`).toBe(true)
      expect(wrapper!.getAttribute('style') || '').toContain('rgb(18, 52, 86)')
    }
    const styles = Array.from(document.querySelectorAll('style'))
      .map((node) => node.textContent || '')
      .join('\n')
    for (const forbidden of ['fakeAlertTheme', 'fakeSpinnerTheme', 'fakeAvatarTheme', 'fakeToastTheme', '.fake-alert-wrap']) {
      expect(styles).not.toContain(forbidden)
    }
    expect(host.querySelector('.vamis-badge__text')?.getAttribute('style') || '').toContain(
      'rgb(7, 8, 9)',
    )
  })
})
