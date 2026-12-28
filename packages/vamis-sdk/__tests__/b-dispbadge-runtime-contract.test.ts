// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  type: string
  native?: string
  data: Record<string, unknown>
}

const rows: Captured[] = []

registerAction('bDispBadgeCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({
    type: event.type,
    native: event.context.nativeEvent?.type,
    data: { ...(event.data || {}) },
  })
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  rows.length = 0
  localStorage.clear()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; locale?: string; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    { notify: () => {}, ...(options.env || {}) },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

const HOST = ['click', 'mouseenter', 'mouseleave']
const MINIMAL: Record<string, Record<string, unknown>> = {
  color: { type: 'color', value: '#ff0000' },
  number: { type: 'number', value: 1234.5 },
  icon: { type: 'icon', icon: 'plus' },
  progress: { type: 'progress', value: 60 },
  qrcode: { type: 'qrcode', value: 'hello' },
  'qr-code': { type: 'qr-code', value: 'alias' },
  barcode: { type: 'barcode', value: '12345' },
  status: { type: 'status', value: 'success' },
  tag: { type: 'tag', label: '标签' },
}

describe('B-DispBadge runtime contract events, value rendering and style boundaries', () => {
  it('fires host/tag mouse events exactly once for all 8 canonicals + qr-code alias', async () => {
    for (const [type, minimal] of Object.entries(MINIMAL)) {
      rows.length = 0
      const { host } = mount({
        type: 'page',
        body: [
          {
            ...minimal,
            onEvent: {
              click: { actions: [{ actionType: 'bDispBadgeCapture' }] },
              mouseenter: { actions: [{ actionType: 'bDispBadgeCapture' }] },
              mouseleave: { actions: [{ actionType: 'bDispBadgeCapture' }] },
            },
          },
        ],
      })
      await flush()
      const target = (host.querySelector(type === 'tag' ? '.vamis-tag' : '.vamis-node .vamis-node') || null) as HTMLElement | null
      expect(target, `${type} target node`).toBeTruthy()
      target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      target!.dispatchEvent(new MouseEvent('mouseenter'))
      target!.dispatchEvent(new MouseEvent('mouseleave'))
      await flush()
      expect(rows.map((row) => row.type), `${type} mouse events`).toEqual(HOST)
      expect(rows.map((row) => row.native), `${type} native types`).toEqual(HOST)
      if (type === 'tag') {
        expect(rows.every((row) => row.data.label === '标签')).toBe(true)
      }
    }
  }, 120000)

  it('emits Tag click/close payloads once, toggles checkable and blocks disabled interaction', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'tag',
          label: '业务标签',
          closable: true,
          checkable: true,
          onEvent: {
            click: { actions: [{ actionType: 'bDispBadgeCapture' }] },
            close: { actions: [{ actionType: 'bDispBadgeCapture' }] },
            mouseenter: { actions: [{ actionType: 'bDispBadgeCapture' }] },
            mouseleave: { actions: [{ actionType: 'bDispBadgeCapture' }] },
          },
        },
      ],
    })
    await flush()
    const tag = host.querySelector<HTMLElement>('.vamis-tag')!
    tag.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click'])
    expect(rows[0].data.label).toBe('业务标签')
    expect(rows[0].native).toBe('click')
    expect(tag.classList.contains('is-checked')).toBe(true)
    tag.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click', 'click'])
    expect(tag.classList.contains('is-checked')).toBe(false)
    rows.length = 0
    const close = host.querySelector<HTMLElement>('.vamis-tag__close')!
    close.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['close'])
    expect(rows[0].data.label).toBe('业务标签')
    expect(rows[0].native).toBe('close')
    expect(tag.classList.contains('is-checked')).toBe(false)

    rows.length = 0
    const disabled = mount({
      type: 'page',
      body: [
        {
          type: 'tag',
          label: '禁用',
          closable: true,
          checkable: true,
          disabled: true,
          onEvent: {
            click: { actions: [{ actionType: 'bDispBadgeCapture' }] },
            close: { actions: [{ actionType: 'bDispBadgeCapture' }] },
          },
        },
      ],
    })
    await flush()
    const disabledTag = disabled.host.querySelector<HTMLElement>('.vamis-tag')!
    disabledTag.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    disabled.host
      .querySelector<HTMLElement>('.vamis-tag__close')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows).toEqual([])
    expect(disabledTag.classList.contains('is-checked')).toBe(false)
  })

  it('renders field-driven values for color, number, icon, progress, qrcode and barcode', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'color', value: '#ff0000' },
        { type: 'color', name: 'c2', defaultColor: '#00ff00' },
        { type: 'color', value: '#0000ff', showValue: false },
        { type: 'color', value: '' },
        { type: 'number', value: 1234.5, precision: 2, prefix: '$', suffix: ' USD' },
        { type: 'number', value: 0.1234, percent: 2 },
        { type: 'number', value: 0.1234, percent: true },
        { type: 'number', value: '12kg', unitOptions: ['kg', 'g'] },
        { type: 'number', value: 'not-a-number' },
        { type: 'icon', icon: 'plus' },
        { type: 'icon', icon: 'fa fa-star' },
        { type: 'icon', icon: 'https://vamis.example/icon.png' },
        { type: 'icon', icon: 'plus', iconContent: 'my-icon-content' },
        { type: 'icon', icon: 'plus', badge: { mode: 'text', text: '5' } },
        { type: 'progress', value: 60 },
        { type: 'progress', value: 30, map: ['#ff0000', '#00ff00'] },
        { type: 'progress', value: 45, map: [{ color: '#112233', value: 20 }, { color: '#445566', value: 60 }] },
        { type: 'progress', value: 50, mode: 'circle', valueTpl: '${value} of 100' },
        { type: 'progress', value: 55, threshold: [{ value: '50', color: 'rgb(1, 2, 3)' }], showThresholdText: true },
        { type: 'progress', value: 20, showLabel: false },
        { type: 'qrcode', value: 'hello', mode: 'svg', codeSize: 160, foregroundColor: '#123456', backgroundColor: '#ffffff' },
        { type: 'qrcode', value: 'hello', mode: 'canvas' },
        { type: 'qrcode', value: '' },
        { type: 'barcode', value: '12345' },
        { type: 'barcode', value: '12345', options: { format: 'CODE39', width: 3 } },
      ],
    })
    await flush()

    const colors = [...host.querySelectorAll<HTMLElement>('.vamis-color-field')]
    expect(colors).toHaveLength(4)
    expect(colors[0].querySelector('.vamis-color-field__value')?.textContent).toBe('#ff0000')
    expect(colors[0].querySelector('.vamis-color-field__preview')?.getAttribute('style') || '').toMatch(/ff0000|rgb\(255, 0, 0\)/i)
    expect(colors[1].querySelector('.vamis-color-field__value')?.textContent).toBe('#00ff00')
    expect(colors[2].querySelector('.vamis-color-field__value')).toBeNull()
    expect(colors[3].querySelector('.vamis-color-field__value')).toBeNull()

    const numbers = [...host.querySelectorAll<HTMLElement>('.vamis-number-field')]
    expect(numbers).toHaveLength(5)
    expect(numbers[0].textContent?.trim()).toBe('$1,234.50 USD')
    expect(numbers[1].textContent?.trim()).toBe('12.34%')
    expect(numbers[2].textContent?.trim()).toBe('12%')
    expect(numbers[3].textContent?.trim()).toBe('12kg')
    expect(numbers[4].textContent?.trim()).toBe('数字无效')

    expect(host.querySelector('.vamis-icon-host.is-builtin .vamis-icon-svg svg')).toBeTruthy()
    expect(host.querySelector('i.fa.fa-star')).toBeTruthy()
    expect(host.querySelector('img[src="https://vamis.example/icon.png"]')).toBeTruthy()
    expect(host.querySelector('.vamis-icon-content.my-icon-content')).toBeTruthy()
    expect(host.querySelector('[data-vamis-badge-host] [data-vamis-badge]')?.textContent?.trim()).toBe('5')

    const progress = [...host.querySelectorAll<HTMLElement>('.vamis-progress')]
    expect(progress).toHaveLength(6)
    expect(progress[0].querySelector('.vamis-progress__bar')?.classList.contains('bg-info')).toBe(true)
    expect(progress[0].querySelector<HTMLElement>('.vamis-progress__bar')?.style.width).toBe('60%')
    expect(progress[0].querySelector('.vamis-progress__text')?.textContent).toBe('60%')
    expect(progress[1].querySelector<HTMLElement>('.vamis-progress__bar')?.getAttribute('style') || '').toMatch(/ff0000|rgb\(255, 0, 0\)/i)
    expect(progress[2].querySelector<HTMLElement>('.vamis-progress__bar')?.getAttribute('style') || '').toMatch(/445566|rgb\(68, 85, 102\)/i)
    expect(progress[3].querySelector('.vamis-progress__circle-svg')).toBeTruthy()
    expect(progress[3].querySelector('.vamis-progress__circle-label')?.textContent).toBe('50 of 100')
    expect(progress[4].querySelector('.vamis-progress__threshold-text')?.textContent).toBe('50%')
    expect(progress[4].querySelector<HTMLElement>('.vamis-progress__threshold')?.style.borderColor).toBe('rgb(1, 2, 3)')
    expect(progress[5].querySelector('.vamis-progress__text')).toBeNull()

    const qrs = [...host.querySelectorAll<HTMLElement>('.vamis-qrcode')]
    expect(qrs).toHaveLength(3)
    const svg = qrs[0].querySelector('svg')!
    expect(svg.getAttribute('width')).toBe('160')
    expect(svg.getAttribute('height')).toBe('160')
    expect(svg.getAttribute('viewBox')).toBe('0 0 160 160')
    expect(svg.querySelector('g')?.getAttribute('fill')).toBe('#123456')
    expect(qrs[1].querySelector('canvas')).toBeTruthy()
    expect(qrs[2].textContent?.trim()).toBe('-')

    const barcodes = [...host.querySelectorAll<HTMLElement>('.vamis-barcode')]
    expect(barcodes).toHaveLength(2)
    expect(barcodes[0].querySelector('img')?.getAttribute('src')?.startsWith('data:image/svg+xml')).toBe(true)
    expect(barcodes[1].querySelector('img')?.getAttribute('src')?.startsWith('data:image/svg+xml')).toBe(true)
  })

  it('renders status mapping priority/source and tag display modes and colors', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'status', value: 'success' },
        { type: 'status', value: 1 },
        { type: 'status', value: '', placeholder: 'NA' },
        { type: 'status', name: 'k', data: { k: 'queue' } },
        { type: 'status', value: 'success', source: { success: { label: '完成', color: 'rgb(1, 2, 3)' } }, labelMap: { success: '旧' } },
        { type: 'status', value: 'success', labelMap: { success: '旧' } },
        { type: 'tag', label: '标签' },
        { type: 'tag', label: '成功', color: 'success', displayMode: 'normal' },
        { type: 'tag', label: '自定义', color: '#ff0000', displayMode: 'normal' },
        { type: 'tag', label: '线性', color: '#00ff00', displayMode: 'rounded' },
        { type: 'tag', label: '状态', color: 'warning', displayMode: 'status' },
        { type: 'tag', label: '可关', closable: true },
      ],
    })
    await flush()
    const statuses = [...host.querySelectorAll<HTMLElement>('.vamis-status')]
    expect(statuses).toHaveLength(6)
    expect(statuses[0].textContent?.trim()).toBe('成功')
    expect(statuses[1].classList.contains('vamis-status--1')).toBe(true)
    expect(statuses[1].querySelector('svg, i.icon')).toBeTruthy()
    expect(statuses[2].textContent?.trim()).toBe('NA')
    expect(statuses[3].textContent?.trim()).toBe('排队中')
    expect(statuses[4].textContent?.trim()).toBe('完成')
    expect(statuses[4].getAttribute('style') || '').toContain('color: rgb(1, 2, 3)')
    expect(statuses[5].textContent?.trim()).toBe('旧')

    const tags = [...host.querySelectorAll<HTMLElement>('.vamis-tag')]
    expect(tags).toHaveLength(6)
    expect(tags[0].className).toContain('vamis-tag--normal')
    expect(tags[1].className).toContain('vamis-tag--normal--success')
    expect(tags[2].getAttribute('style') || '').toMatch(/ff0000|rgb\(255, 0, 0\)/i)
    expect(tags[3].className).toContain('vamis-tag--rounded')
    expect(tags[3].getAttribute('style') || '').toMatch(/00ff00|rgb\(0, 255, 0\)/i)
    expect(tags[4].className).toContain('vamis-tag--status')
    expect(tags[4].querySelector('.vamis-tag__prev')).toBeTruthy()
    expect(tags[5].querySelector('.vamis-tag__close')).toBeTruthy()
  })

  it('keeps explicit empty styles: generic className/style land on nodes and unknown themeCss never injects CSS', async () => {
    const body = Object.values(MINIMAL).map((schema, index) => ({
      ...schema,
      name: `${String(schema.type).replace('-', '_')}_${index}`,
      className: 'badge-business-cls',
      style: { color: 'rgb(18, 52, 86)' },
      themeCss: { fakeBadgeTheme: { background: 'yellow' } },
      wrapperCustomStyle: { '.fake-badge': { padding: '3px' } },
    }))
    const { host } = mount({ type: 'page', body })
    await flush()
    const nodes = [...host.querySelectorAll<HTMLElement>('.vamis-node')].slice(1)
    expect(nodes.length).toBeGreaterThanOrEqual(body.length)
    for (const node of nodes) {
      expect(node.classList.contains('badge-business-cls')).toBe(true)
      expect(node.getAttribute('style') || '').toContain('color: rgb(18, 52, 86)')
    }
    const styleText = [...document.querySelectorAll('style')].map((node) => node.textContent || '').join('\n')
    expect(styleText).not.toContain('fakeBadgeTheme')
    expect(styleText).not.toContain('.fake-badge')
  })
})
