import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Parameters<typeof embed>[3],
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

function click(el: Element | null) {
  if (!el) throw new Error('click target missing')
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

describe('Color / Date / Number renderers', () => {
  it('Color renders 16px preview swatch, value text, defaultColor and showValue', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'color', value: '#108cee', className: 'c-one' },
        { type: 'color', name: 'none', defaultColor: '#f38900' },
        { type: 'color', value: '#04c1ba', showValue: false },
        { type: 'color', name: 'missing' },
      ],
    })
    await flush()
    const roots = host.querySelectorAll('.vamis-color-field')
    expect(roots).toHaveLength(4)
    const icon = roots[0].querySelector('.vamis-color-field__preview') as HTMLElement
    expect(icon.style.backgroundColor.toLowerCase()).toBe('#108cee')
    expect(roots[0].querySelector('.vamis-color-field__value')?.textContent).toBe('#108cee')
    expect((roots[1].querySelector('.vamis-color-field__preview') as HTMLElement).style.backgroundColor.toLowerCase()).toBe('#f38900')
    expect(roots[1].querySelector('.vamis-color-field__value')?.textContent).toBe('#f38900')
    expect(roots[2].querySelector('.vamis-color-field__value')).toBeNull()
    expect(roots[3].querySelector('.vamis-color-field__value')).toBeNull()
    expect(roots[0].classList.contains('c-one')).toBe(true)
  })

  it('Date follows format / valueFormat / displayFormat / timezone / fromNow / placeholder', async () => {
    const { host } = mount({
      type: 'page',
      data: { name: '2020-06-05 03:05:07' },
      body: [
        { type: 'date', value: '1591326307' },
        { type: 'date', value: '2020/4/14 19:59:50', valueFormat: 'YYYY/MM/DD HH:mm:ss', format: 'YYYY年MM月DD日 HH时mm分ss秒' },
        { type: 'datetime', value: '1591326307', displayFormat: 'YYYY/MM/DD HH:mm:ss' },
        { type: 'time', value: '1591326307', displayTimeZone: 'UTC' },
        { type: 'month', value: '1591326307' },
        { type: 'date', value: 'not-a-date', placeholder: '空' },
        { type: 'date', value: 'not-a-date', placeholder: '' },
        { type: 'datetime', name: 'name', valueFormat: 'YYYY-MM-DD HH:mm:ss' },
        { type: 'date', value: '1591326307', fromNow: true },
      ],
    })
    await flush()
    const roots = [...host.querySelectorAll('.vamis-date-field')]
    expect(roots[0].textContent?.trim()).toMatch(/^2020-06-0[56]$/)
    expect(roots[1].textContent?.trim()).toBe('2020年04月14日 19时59分50秒')
    expect(roots[2].textContent?.trim()).toMatch(/^2020\/06\/0[56] \d{2}:05:07$/)
    expect(roots[3].textContent?.trim()).toBe('03:05')
    expect(roots[4].textContent?.trim()).toMatch(/^2020-06$/)
    expect(roots[5].textContent?.trim()).toBe('空')
    expect(roots[5].querySelector('.vamis-text-muted')).toBeTruthy()
    expect(roots[6].textContent?.trim()).toBe('日期无效')
    expect(roots[6].querySelector('.text-danger')).toBeTruthy()
    expect(roots[7].textContent?.trim()).toBe('2020-06-05 03:05:07')
    expect(roots[8].textContent?.trim()).toMatch(/(前|ago)$/)
    expect(roots[8].querySelector('[title]')?.getAttribute('title')).toMatch(/^2020-06-0[56]$/)
  })

  it('Number renders precision, percent, kilobit, unitOptions, prefix/suffix and invalid', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'number', value: 13525646.3, precision: 2 },
        { type: 'number', value: 0.896, percent: 1 },
        { type: 'number', value: '1589.98公里', unitOptions: ['公里', '米'], prefix: '￥' },
        { type: 'number', value: 13525646.3, kilobitSeparator: false, affix: '元' },
        { type: 'number', value: 'abc' },
        { type: 'number', value: null, placeholder: '无' },
      ],
    })
    await flush()
    const roots = [...host.querySelectorAll('.vamis-number-field')]
    expect(roots[0].textContent?.trim()).toBe('13,525,646.30')
    expect(roots[1].textContent?.trim()).toBe('89.6%')
    expect(roots[2].textContent?.trim()).toBe('￥1,589.98公里')
    expect(roots[3].textContent?.trim()).toBe('13525646.3元')
    expect(roots[4].textContent?.trim()).toBe('数字无效')
    expect(roots[4].querySelector('.text-danger')).toBeTruthy()
    expect(roots[5].textContent?.trim()).toBe('无')
  })
})

describe('Shape / Sparkline / Slider', () => {
  it('Shape renders Amis paths, scale transform, stroke modes, custom paths, click event', async () => {
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'shape', shapeType: 'square', width: 100, height: 50, color: '#ff0000', stroke: '#00ff00', strokeWidth: 2, strokeType: 'dash' },
        { type: 'shape', shapeType: 'circle', radius: 4, className: 'shape-class' },
        { type: 'shape', shapeType: 'star' },
        { type: 'shape', shapeType: 'custom', paths: ['M0 0 L10 10 Z'] },
        { type: 'shape', shapeType: 'triangle', onEvent: { click: { actions: [{ actionType: 'toast', args: { msg: 'shape-click' } }] } } },
      ],
    }, undefined, { notify })
    await flush()
    const shapes = host.querySelectorAll('.vamis-shape')
    expect(shapes).toHaveLength(5)
    const first = shapes[0] as HTMLElement
    expect(first.style.width).toBe('100px')
    expect(first.style.height).toBe('50px')
    const svg = first.querySelector('svg') as SVGElement
    expect(svg.style.transform).toBe('scale(0.5, 0.25)')
    expect(svg.getAttribute('fill')).toBe('#ff0000')
    const path = svg.querySelector('path') as SVGPathElement
    expect(path.getAttribute('d')).toBe('M0,0L200,0L200,200L0,200Z')
    expect(path.getAttribute('stroke')).toBe('#00ff00')
    expect(path.getAttribute('stroke-width')).toBe('2')
    expect(path.getAttribute('stroke-dasharray')).toBe('4,2')
    expect(shapes[1].classList.contains('shape-class')).toBe(true)
    expect(shapes[1].querySelector('path')?.getAttribute('d')).toContain('A')
    expect(shapes[3].querySelector('path')?.getAttribute('d')).toBe('M0 0 L10 10 Z')
    click(shapes[4])
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'shape-click')).toBe(true)
  })

  it('Sparkline defaults to 100x50, geometry matches values, placeholder and clickAction', async () => {
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'sparkline', value: [3, 5, 2, 4, 1, 8, 3, 7] },
        { type: 'sparkline', value: [1, 2, 3], width: 200, height: 100, clickAction: { actionType: 'toast', args: { msg: 'spark-click' } } },
        { type: 'sparkline', value: [], placeholder: '无数据' },
        { type: 'sparkline', value: [{ value: 2, label: 'a' }, { value: 4, label: 'b' }] },
      ],
    }, undefined, { notify })
    await flush()
    const items = host.querySelectorAll('.vamis-sparkline')
    expect(items).toHaveLength(4)
    const svg = items[0].querySelector('svg') as SVGSVGElement
    expect(svg.getAttribute('width')).toBe('100')
    expect(svg.getAttribute('height')).toBe('50')
    const line = svg.querySelector('.vamis-sparkline__line') as SVGPathElement
    expect(line.getAttribute('d')).toBe('M 0 35.714285714285715 L 14.285714285714286 21.428571428571427 L 28.571428571428573 42.857142857142854 L 42.85714285714286 28.571428571428573 L 57.142857142857146 50 L 71.42857142857143 0 L 85.71428571428572 35.714285714285715 L 100 7.142857142857146')
    const area = svg.querySelector('.vamis-sparkline__area') as SVGPathElement
    expect(area.getAttribute('d')).toContain('V 50 L 0 50 Z')
    const second = items[1] as HTMLElement
    expect(second.classList.contains('vamis-sparkline--clickable')).toBe(true)
    expect(second.querySelector('svg')?.getAttribute('width')).toBe('200')
    click(second)
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'spark-click')).toBe(true)
    expect(items[2].textContent?.trim()).toBe('无数据')
    expect(items[2].querySelector('svg')).toBeNull()
    expect(items[3].querySelector('svg')?.getAttribute('width')).toBe('100')
  })

  it('Slider renders left/body/right with Amis widths, mobile swipe fires show/hide events', async () => {
    const notify = vi.fn()
    const schema = {
      type: 'page',
      body: {
        type: 'slider',
        mobileUI: true,
        bodyWidth: '60%',
        body: [{ type: 'tpl', tpl: 'BODY' }],
        left: [{ type: 'tpl', tpl: 'LEFT' }],
        right: [{ type: 'tpl', tpl: 'RIGHT' }],
        onEvent: {
          rightShow: { actions: [{ actionType: 'toast', args: { msg: 'right-show' } }] },
          rightHide: { actions: [{ actionType: 'toast', args: { msg: 'right-hide' } }] },
          leftShow: { actions: [{ actionType: 'toast', args: { msg: 'left-show' } }] },
          leftHide: { actions: [{ actionType: 'toast', args: { msg: 'left-hide' } }] },
        },
      },
    }
    const { host } = mount(schema, undefined, { notify })
    await flush()
    const root = host.querySelector('.vamis-slider') as HTMLElement
    const left = root.querySelector('.vamis-slider__left') as HTMLElement
    const body = root.querySelector('.vamis-slider__body') as HTMLElement
    const right = root.querySelector('.vamis-slider__right') as HTMLElement
    expect(left.style.width).toBe('0%')
    expect(right.style.width).toBe('0%')
    expect(root.textContent).toContain('BODY')
    expect(root.querySelector('.vamis-card')).toBeNull()
    body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 200 }))
    body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 160 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 160 }))
    await flush()
    expect(right.style.width).toBe('20%')
    expect(notify.mock.calls.some((c) => c[1] === 'right-show')).toBe(true)
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 400 }))
    await flush()
    expect(right.style.width).toBe('0%')
    expect(notify.mock.calls.some((c) => c[1] === 'right-hide')).toBe(true)
    body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 100 }))
    body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 140 }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 140 }))
    await flush()
    expect(left.style.width).toBe('20%')
    expect(notify.mock.calls.some((c) => c[1] === 'left-show')).toBe(true)
  })
})

describe('Property / Steps / Timeline / GridNav', () => {
  it('Property lays out columns/spans like Amis, supports simple mode, schemas, visibleOn and source', async () => {
    const { host } = mount({
      type: 'page',
      data: { title: 'T1', cpu: 2, items: [{ label: 'A', content: '1' }, { label: 'B', content: '2', span: 2 }, { label: 'C', content: '3' }] },
      body: [
        { type: 'property', title: '${title}', items: [{ label: 'cpu', content: '1 core' }, { label: 'mem', content: '4G' }, { label: 'disk', content: '80G' }, { label: 'net', content: '4M', span: 2 }, { label: 'hid', content: 'x', visibleOn: 'data.cpu > 1' }] },
        { type: 'property', mode: 'simple', separator: '：', items: [{ label: 'a', content: 'b' }] },
        { type: 'property', labelStyle: { fontWeight: 'bold' }, contentStyle: { textAlign: 'right' }, items: [{ label: 'tpl', content: { type: 'tpl', tpl: '<b>bold</b>' } }] },
        { type: 'property', column: 2, source: '${items}' },
      ],
    })
    await flush()
    const props = host.querySelectorAll('.vamis-property')
    expect(props).toHaveLength(4)
    const firstRows = props[0].querySelectorAll('tbody tr')
    expect(props[0].querySelector('thead th')?.getAttribute('colspan')).toBe('6')
    expect(props[0].querySelector('thead th')?.textContent?.trim()).toBe('T1')
    expect(firstRows.length).toBe(2)
    expect(firstRows[0].querySelectorAll('th').length).toBe(3)
    expect(firstRows[0].querySelectorAll('td').length).toBe(3)
    expect(firstRows[1].querySelector('td')?.getAttribute('colspan')).toBe('3')
    expect(props[0].textContent).not.toContain('x')
    expect(props[1].classList.contains('vamis-property--simple')).toBe(true)
    expect(props[1].querySelector('td')?.textContent?.replace(/\s+/g, '')).toBe('a：b')
    expect(props[2].querySelector('th')?.getAttribute('style')).toContain('font-weight: bold')
    expect(props[2].querySelector('td')?.getAttribute('style')).toContain('text-align: right')
    expect(props[2].querySelector('td b')?.textContent).toBe('bold')
    expect(props[3].querySelectorAll('tbody tr').length).toBe(3)
    expect(props[3].querySelector('tbody td')?.getAttribute('colspan')).toBe('1')
    expect(props[3].querySelectorAll('tbody tr')[1].querySelector('td')?.textContent).toBe('2')
    expect(props[3].querySelectorAll('tbody tr')[1].querySelector('td')?.getAttribute('colspan')).toBe('3')
    expect(props[3].querySelectorAll('tbody tr')[2].querySelector('td')?.textContent).toBe('3')
  })

  it('Steps handles status, string/value matching, vertical, progressDot, simple and remote source', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'steps', value: 1, mode: 'vertical',
          steps: [{ title: 'First', subTitle: 'sub', description: 'desc' }, { title: 'Second' }, { title: 'Last' }],
        },
        {
          type: 'steps', value: 'b',
          status: { a: 'finish', b: 'error', c: 'wait' },
          steps: [{ title: 'First', value: 'a' }, { title: 'Second', value: 'b' }, { title: 'Third', value: 'c' }],
        },
        { type: 'steps', value: 1, progressDot: true, steps: [{ title: 'A' }, { title: 'B' }, { title: 'C' }] },
        { type: 'steps', value: 0, labelPlacement: 'vertical', steps: [{ title: 'A' }, { title: 'B' }] },
        { type: 'steps', mode: 'simple', value: 0, steps: [{ title: 'A' }, { title: 'B' }] },
      ],
    })
    await flush()
    const lists = host.querySelectorAll('.vamis-steps')
    expect(lists).toHaveLength(5)
    expect(lists[0].classList.contains('vamis-steps--vertical')).toBe(true)
    expect(lists[0].querySelectorAll('.vamis-steps__item')).toHaveLength(3)
    const firstItems = lists[0].querySelectorAll('.vamis-steps__item')
    expect(firstItems[0].classList.contains('is-finish')).toBe(true)
    expect(firstItems[1].classList.contains('is-process')).toBe(true)
    expect(firstItems[2].classList.contains('is-wait')).toBe(true)
    expect(firstItems[0].querySelector('.vamis-steps__icon svg')).toBeTruthy()
    expect(firstItems[1].textContent).toContain('2')
    expect(firstItems[0].querySelector('.vamis-steps__sub-title')?.textContent?.trim()).toBe('sub')
    expect(firstItems[0].querySelector('.vamis-steps__description')?.textContent?.trim()).toBe('desc')
    const secondItems = lists[1].querySelectorAll('.vamis-steps__item')
    expect(secondItems[0].classList.contains('is-finish')).toBe(true)
    expect(secondItems[1].classList.contains('is-error')).toBe(true)
    expect(secondItems[2].classList.contains('is-wait')).toBe(true)
    expect(secondItems[1].querySelector('.vamis-steps__icon')).toBeTruthy()
    expect(lists[2].classList.contains('vamis-steps--progress-dot')).toBe(true)
    expect(lists[2].querySelectorAll('.vamis-steps__progress-dot')).toHaveLength(3)
    expect(lists[3].classList.contains('vamis-steps--placement-vertical')).toBe(true)
    expect(lists[4].classList.contains('vamis-steps--simple')).toBe(true)
    expect(lists[4].querySelectorAll('.vamis-steps__icon-line')).toHaveLength(1)
  })

  it('Steps loads remote API source overriding steps/value/status', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      data: { steps: [{ title: 'RemoteA', value: 'a' }, { title: 'RemoteB', value: 'b' }], value: 'b', status: 'error' },
    }))
    const { host } = mount(
      { type: 'steps', name: 'st', source: '/api/mock2/steps/get' },
      undefined,
      { fetcher: fetcher as any },
    )
    await waitFor(() => host.querySelectorAll('.vamis-steps__item').length === 2)
    expect(fetcher).toHaveBeenCalled()
    const items = host.querySelectorAll('.vamis-steps__item')
    expect(items[0].classList.contains('is-finish')).toBe(true)
    expect(items[1].classList.contains('is-error')).toBe(true)
    expect(items[1].textContent).toContain('RemoteB')
  })

  it('Timeline renders vertical/horizontal, reverse, colors, dotSize/hideDot, icons, title schema, cardSchema and variable source', async () => {
    const { host } = mount({
      type: 'page',
      data: {
        list: [
          { time: '2020-01-01', title: 'First', detail: 'd1', color: 'success' },
          { time: '2020-01-02', title: 'Second', detail: 'd2', color: '#ffb200', dotSize: 'xl', lineColor: '#2e86d3' },
          { time: '2020-01-03', title: 'Third', hideDot: true, icon: '${image}', image: 'https://example.com/a.svg' },
        ],
      },
      body: [
        { type: 'timeline', reverse: true, mode: 'alternate', direction: 'vertical', items: [{ time: 't1', title: 'a' }, { time: 't2', title: 'b' }], timeClassName: 't-time', titleClassName: 't-title', detailClassName: 't-detail' },
        {
          type: 'timeline', direction: 'horizontal', mode: 'top',
          items: [
            { time: '2020-01-01', title: 'First', detail: 'detail1', color: 'success', align: 'left' },
            { time: '2020-01-02', title: [{ type: 'tpl', tpl: 'Rich' }, { type: 'button', label: '查看', level: 'link' }], cardSchema: undefined },
            { time: '2020-01-03', title: 'Card', cardSchema: { type: 'card', title: 'CardTitle', body: 'CardBody' } },
          ],
        },
        { type: 'timeline', source: '${list}' },
        { type: 'timeline', direction: 'horizontal', mode: 'alternate', items: [{ time: 't1', title: 'a' }, { time: 't2', title: 'b' }] },
      ],
    })
    await flush()
    const timelines = host.querySelectorAll('.vamis-timeline')
    expect(timelines).toHaveLength(4)
    expect(timelines[0].classList.contains('vamis-timeline--vertical')).toBe(true)
    expect(timelines[0].classList.contains('vamis-timeline--alternate')).toBe(true)
    const ti0 = timelines[0].querySelectorAll('.vamis-timeline__item')
    expect(ti0[0].textContent).toContain('t2')
    expect(ti0[0].querySelector('.vamis-timeline__time')?.classList.contains('t-time')).toBe(true)
    expect(timelines[1].classList.contains('vamis-timeline--horizontal')).toBe(true)
    expect(timelines[1].classList.contains('vamis-timeline--top')).toBe(true)
    expect(timelines[1].querySelectorAll('.vamis-timeline__first-line > *').length).toBe(3)
    expect(timelines[1].querySelectorAll('.vamis-timeline__line-row > *').length).toBe(3)
    expect(timelines[1].querySelectorAll('.vamis-timeline__second-line > *').length).toBe(3)
    const richTitle = [...timelines[1].querySelectorAll('.vamis-timeline__title')].find((el) => el.textContent?.includes('Rich'))
    expect(richTitle?.textContent).toContain('查看')
    expect(timelines[1].querySelector('.vamis-card')).toBeTruthy()
    const second = timelines[2]
    expect(second.querySelectorAll('.vamis-timeline__item').length).toBe(3)
    const dot1 = second.querySelectorAll('.vamis-timeline__dot')[0] as HTMLElement
    expect(dot1.classList.contains('vamis-timeline__dot--success')).toBe(true)
    const dot2 = second.querySelectorAll('.vamis-timeline__dot')[1] as HTMLElement
    expect(dot2.style.backgroundColor.toLowerCase()).toBe('#ffb200')
    const axle2 = second.querySelectorAll('.vamis-timeline__axle')[1]
    expect(axle2.classList.contains('vamis-timeline__size-xl')).toBe(true)
    expect((axle2.querySelector('.vamis-timeline__line') as HTMLElement).style.backgroundColor.toLowerCase()).toBe('#2e86d3')
    expect(second.querySelectorAll('.vamis-timeline__axle')[2].classList.contains('vamis-timeline__hide-dot')).toBe(true)
    expect(second.querySelectorAll('.vamis-timeline__icon')).toHaveLength(1)
    expect(second.querySelectorAll('.vamis-timeline__axle')[2].querySelector('.vamis-timeline__icon')).toBeTruthy()
  })

  it('GridNav renders flex cells, iconRatio/gutter/square/direction/badge and click actions', async () => {
    const jumpTo = vi.fn()
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      data: { items: [
        { icon: 'https://example.com/1.png', text: 'A', link: 'https://example.com/go', blank: true, badge: { text: '1' } },
        { icon: 'https://example.com/2.png', text: 'B', clickAction: { actionType: 'toast', args: { msg: 'grid-click' } } },
        { icon: 'https://example.com/3.png', text: 'C', link: '/docs/index' },
      ] },
      body: [
        { type: 'grid-nav', source: '${items}', itemClassName: 'gi', contentClassName: 'gc' },
        { type: 'grid-nav', source: '${items}', columnNum: 3, square: true, gutter: 20, border: false, direction: 'horizontal', iconRatio: '40', center: false },
        { type: 'grid-nav', options: [{ icon: 'https://example.com/a.png', text: 'Opt' }] },
        { type: 'grid-nav', name: 'missing' },
      ],
    }, undefined, { jumpTo, notify })
    await flush()
    const navs = host.querySelectorAll('.vamis-grid-nav')
    expect(navs).toHaveLength(3)
    const cells = navs[0].children
    expect(cells).toHaveLength(3)
    expect((cells[0] as HTMLElement).style.flexBasis).toBe('25%')
    expect(cells[0].classList.contains('gi')).toBe(true)
    const content0 = cells[0].firstElementChild as HTMLElement
    expect(content0.classList.contains('gc')).toBe(true)
    expect((cells[0].querySelector('img') as HTMLElement).style.width).toBe('60%')
    expect(cells[0].querySelector('.vamis-badge')).toBeTruthy()
    expect(navs[0].classList.contains('vamis-grid-nav--top')).toBe(true)
    const nav2 = navs[1] as HTMLElement
    expect(nav2.style.paddingLeft).toBe('20px')
    expect(nav2.classList.contains('vamis-grid-nav--top')).toBe(false)
    expect((nav2.children[0] as HTMLElement).style.flexBasis).toBe('33.333333333333336%')
    expect((nav2.children[0] as HTMLElement).style.paddingTop).toBe('33.333333333333336%')
    expect((nav2.children[0] as HTMLElement).style.paddingRight).toBe('')
    expect((nav2.children[1] as HTMLElement).style.marginTop).toBe('')
    expect((nav2.children[0].firstElementChild as HTMLElement).classList.contains('vamis-grid-nav__content--horizontal')).toBe(true)
    expect((nav2.querySelector('img') as HTMLElement).style.width).toBe('40%')
    click(content0)
    click(cells[1].firstElementChild)
    click(navs[1].children[2].firstElementChild)
    await flush()
    expect(jumpTo).toHaveBeenCalledWith('https://example.com/go', expect.objectContaining({ blank: true, actionType: 'url' }))
    expect(jumpTo).toHaveBeenCalledWith('/docs/index', expect.objectContaining({ actionType: 'link' }))
    expect(notify.mock.calls.some((c) => c[1] === 'grid-click')).toBe(true)
  })
})

describe('Barcode / QRCode', () => {
  it('Barcode renders a JsBarcode-sized SVG image using options', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'barcode', value: 'vamis' },
        { type: 'barcode', value: '123', options: { format: 'pharmacode', lineColor: '#0aa', width: '4', height: '40' }, className: 'bc' },
        { type: 'barcode', name: 'missing' },
      ],
    })
    await flush()
    const roots = host.querySelectorAll('.vamis-barcode')
    expect(roots).toHaveLength(3)
    const img = roots[0].querySelector('img') as HTMLImageElement
    expect(img.getAttribute('src')).toContain('data:image/svg+xml')
    const decoded = decodeURIComponent(img.getAttribute('src') || '')
    expect(decoded).toContain('width="200px"')
    expect(decoded).toContain('height="142px"')
    const second = roots[1].querySelector('img') as HTMLImageElement
    expect(second).toBeTruthy()
    const decoded2 = decodeURIComponent(second.getAttribute('src') || '')
    expect(decoded2).toContain('height="82px"')
    expect(decoded2).toContain('width="116px"')
    expect(decoded2).toContain('#0aa')
    expect(roots[1].classList.contains('bc')).toBe(true)
    expect(roots[2].querySelector('img')).toBeNull()
  })

  it('QRCode defaults to canvas 128 with class, supports svg mode / logo / styles / placeholder / tooLong', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'qrcode', value: 'https://vamis.example/qr', qrcodeClassName: 'qr-cls' },
        { type: 'qrcode', value: 'https://vamis.example/qr', mode: 'svg', codeSize: 160, backgroundColor: '#108cee', foregroundColor: '#000', eyeType: 'rounded', pointType: 'circle', pointSize: 'sm', qrcodeClassName: 'qr-svg' },
        { type: 'qrcode', value: 'hello', mode: 'svg', imageSettings: { src: 'https://example.com/logo.png', width: 20, height: 20, x: 10, y: 10 } },
        { type: 'qrcode', value: '' },
        { type: 'qrcode', value: 'x'.repeat(2954), mode: 'svg' },
        { type: 'qrcode', value: 'abc', mode: 'svg', eyeBorderColor: 'red', eyeInnerColor: 'blue' },
      ],
    })
    await flush()
    const roots = host.querySelectorAll('.vamis-qrcode')
    expect(roots).toHaveLength(6)
    const canvas = roots[0].querySelector('canvas') as HTMLCanvasElement
    expect(canvas).toBeTruthy()
    expect(canvas.getAttribute('width')).toBe('128')
    expect(canvas.classList.contains('qr-container')).toBe(true)
    expect(canvas.classList.contains('qr-canvas')).toBe(true)
    expect(canvas.classList.contains('qr-cls')).toBe(true)
    const svg = roots[1].querySelector('svg') as SVGSVGElement
    expect(svg.getAttribute('width')).toBe('160')
    expect(svg.classList.contains('qr-svg')).toBe(true)
    expect(svg.style.backgroundColor.toLowerCase()).toBe('#108cee')
    expect([...svg.querySelectorAll('path')].length).toBe(3)
    const logoRoot = roots[2].querySelector('svg') as SVGSVGElement
    expect(logoRoot.querySelector('image')?.getAttribute('href')).toBe('https://example.com/logo.png')
    expect(logoRoot.querySelector('rect')?.getAttribute('fill')).toBe('#fff')
    expect(roots[3].textContent?.trim()).toBe('-')
    expect(roots[4].querySelector('.text-danger')?.textContent).toContain('2953')
    const coloredPaths = roots[5].querySelectorAll('path')
    expect(coloredPaths[0].getAttribute('fill')).toBe('red')
    expect(coloredPaths[1].getAttribute('fill')).toBe('blue')
  })

  it('QRCode saveAs action downloads SVG through componentId', async () => {
    const downloads: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
    })
    const create = vi.fn(() => 'blob:qr')
    const revoke = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'button', label: 'save', onEvent: { click: { actions: [{ actionType: 'saveAs', componentId: 'qr1', args: { name: 'download.svg' } }] } } },
        { type: 'qrcode', id: 'qr1', value: 'https://vamis.example', mode: 'svg' },
      ],
    })
    await flush()
    click(host.querySelector('button'))
    await flush(12)
    expect(create).toHaveBeenCalled()
    expect(downloads).toContain('download.svg')
  })
})

describe('Carousel / Video / IFrame / Log / Markdown / SearchBox', () => {
  it('Carousel switches via arrows/dots, respects loop=false and component actions, renders multiple and itemSchema', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'carousel', id: 'car1', auto: false, animation: 'fade', height: 200, options: [{ html: '<b>A</b>' }, { html: '<b>B</b>' }, { html: '<b>C</b>' }] },
        { type: 'button', label: 'next', onEvent: { click: { actions: [{ actionType: 'next', componentId: 'car1' }] } } },
        { type: 'button', label: 'prev', onEvent: { click: { actions: [{ actionType: 'prev', componentId: 'car1' }] } } },
        { type: 'button', label: 'goto', onEvent: { click: { actions: [{ actionType: 'goto-image', componentId: 'car1', args: { activeIndex: 3 } }] } } },
        { type: 'carousel', auto: false, loop: false, controls: ['arrows'], options: ['one', 'two'] },
        { type: 'carousel', auto: false, multiple: { count: 3 }, animation: 'slide', duration: 1000, options: ['1', '2', '3', '4'] },
        { type: 'carousel', auto: false, options: [{ itemSchema: { type: 'tpl', tpl: 'X ${title}' }, title: 't' }] },
      ],
    })
    await flush()
    const cars = host.querySelectorAll('.vamis-carousel')
    expect(cars).toHaveLength(4)
    const root = cars[0] as HTMLElement
    expect(root.classList.contains('vamis-carousel--light')).toBe(true)
    expect(root.style.height).toBe('200px')
    expect(root.querySelectorAll('.vamis-carousel__item')).toHaveLength(1)
    expect(root.querySelector('.vamis-carousel__item')?.textContent).toContain('A')
    expect(root.querySelectorAll('.vamis-carousel__dot')).toHaveLength(3)
    expect(root.querySelectorAll('.vamis-carousel__left-arrow')).toHaveLength(1)
    const btns = host.querySelectorAll('button')
    click(btns[0])
    await waitFor(() => host.querySelectorAll('.vamis-carousel__dot')[1].classList.contains('is-active'))
    expect(host.querySelectorAll('.vamis-carousel__dot.is-active')[0].textContent).toBe('')
    expect(host.querySelectorAll('.vamis-carousel__item.in')[0].textContent).toContain('B')
    click(host.querySelectorAll('.vamis-carousel__dot')[2])
    await waitFor(() => host.querySelectorAll('.vamis-carousel__dot.is-active')[0] === host.querySelectorAll('.vamis-carousel__dot')[2])
    click(btns[2])
    await flush(10)
    expect(host.querySelectorAll('.vamis-carousel__item.in')[0].textContent).toContain('C')
    const second = cars[1] as HTMLElement
    click(second.querySelector('.vamis-carousel__right-arrow'))
    await flush(10)
    expect(second.querySelector('.vamis-carousel__left-arrow')).toBeTruthy()
    expect(second.querySelectorAll('.vamis-carousel__dot').length).toBe(0)
    expect(second.querySelector('.vamis-carousel__item')?.textContent).toContain('one')
    click(second.querySelector('.vamis-carousel__right-arrow'))
    await flush(10)
    expect(second.querySelector('.vamis-carousel__item.in')?.textContent).toContain('two')
    click(second.querySelector('.vamis-carousel__right-arrow'))
    await flush(10)
    expect(second.querySelector('.vamis-carousel__item.in')?.textContent).toContain('two')
    const third = cars[2] as HTMLElement
    expect(third.querySelectorAll('.vamis-carousel__item > div')).toHaveLength(3)
    expect((third.querySelector('.vamis-carousel__item > div') as HTMLElement).style.width).toBe('33.333333333333336%')
    expect(cars[3].querySelector('.vamis-carousel__item')?.textContent).toContain('X t')
  })

  it('Video strips raw: prefix, renders big play/frames/rates/splitPoster and emits play events', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event('play'))
      return Promise.resolve()
    })
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event('pause'))
    })
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'video',
          src: 'raw:https://example.com/v.mp4',
          poster: 'raw:https://example.com/p.png',
          autoPlay: false,
          muted: true,
          loop: true,
          playerClassName: 'vp',
          rates: [1, 1.5, 2],
          onEvent: { play: { actions: [{ actionType: 'toast', args: { msg: 'played' } }] } },
        },
        {
          type: 'video',
          src: 'https://example.com/v.mp4',
          poster: 'https://example.com/p.png',
          jumpFrame: true,
          jumpBufferDuration: 0,
          frames: { '00:10': '', '00:20': 'https://example.com/f.png' },
          columnsCount: 2,
        },
        {
          type: 'video',
          src: 'https://example.com/v.mp4',
          poster: 'https://example.com/p.png',
          splitPoster: true,
        },
      ],
    }, undefined, { notify })
    await flush()
    const videos = host.querySelectorAll('.vamis-video')
    expect(videos).toHaveLength(3)
    const first = videos[0] as HTMLElement
    const player = first.querySelector('.vamis-video__player') as HTMLElement
    expect(player.classList.contains('vp')).toBe(true)
    expect((player.querySelector('video') as HTMLVideoElement).getAttribute('src')).toBe('https://example.com/v.mp4')
    const posterLayer = player.querySelector('.vamis-video__poster') as HTMLElement
    expect(posterLayer).toBeTruthy()
    expect(posterLayer.style.backgroundImage).toContain('https://example.com/p.png')
    expect(player.querySelector('video')?.hasAttribute('autoplay')).toBe(false)
    expect(player.querySelector('video')?.hasAttribute('loop')).toBe(true)
    expect(player.querySelectorAll('.vamis-video__rate option')).toHaveLength(3)
    expect(player.querySelector('.vamis-video__big-play')).toBeTruthy()
    click(player.querySelector('.vamis-video__big-play'))
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'played')).toBe(true)
    expect(player.querySelector('.vamis-video__big-play')).toBeNull()
    expect(player.classList.contains('is-started')).toBe(true)
    const second = videos[1] as HTMLElement
    const frames = second.querySelectorAll('.vamis-video__frame')
    expect(frames).toHaveLength(2)
    expect(frames[0].textContent).toContain('00:10')
    expect(second.querySelector('.vamis-video__cursor')).toBeTruthy()
    expect(second.querySelectorAll('.vamis-video__frame-item > div')).toHaveLength(2)
    click(frames[0])
    await flush()
    expect((second.querySelector('video') as HTMLVideoElement).currentTime).toBe(10)
    const third = videos[2] as HTMLElement
    expect(third.querySelector('.vamis-video__player')).toBeTruthy()
    expect(third.textContent).toContain('封面')
    expect(third.textContent).toContain('- x -')
  })

  it('IFrame validates URLs, applies attrs/styles and handles amis messages, resize and events', async () => {
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'iframe', src: 'https://example.com/page', height: 300, name: 'fr1', allow: 'fullscreen',
          frameBorder: 0, className: 'ifr', style: { border: '0' },
          onEvent: { detail: { actions: [{ actionType: 'toast', args: { msg: 'detail:${iframeId}' } }] } },
          events: { other: { actionType: 'toast', args: { msg: 'legacy' } } },
        },
        { type: 'iframe', src: 'javascript:alert(1)' },
        { type: 'iframe', src: 'data:text/html;base64,PGI+aGk8L2I+' },
        { type: 'iframe', src: 'https://example.com/${id}', name: 'dyn' },
      ],
    }, { id: '42' }, { notify })
    await flush()
    const iframes = host.querySelectorAll('iframe')
    expect(iframes).toHaveLength(3)
    const first = iframes[0] as HTMLIFrameElement
    expect(first.getAttribute('src')).toBe('https://example.com/page')
    expect(first.getAttribute('allow')).toBe('fullscreen')
    expect(first.getAttribute('name')).toBe('fr1')
    expect(first.classList.contains('vamis-iframe')).toBe(true)
    expect(first.classList.contains('ifr')).toBe(true)
    expect(first.style.height).toBe('300px')
    expect(first.style.width).toBe('100%')
    expect(host.textContent).toContain('iframe 地址不合法')
    expect(iframes[2].getAttribute('src')).toBe('https://example.com/42')
    window.dispatchEvent(new MessageEvent('message', { data: { type: 'amis:detail', data: { iframeId: '111' } } }))
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'detail:111')).toBe(true)
    window.dispatchEvent(new MessageEvent('message', { data: { type: 'amis:other', data: {} } }))
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'legacy')).toBe(true)
    window.dispatchEvent(new MessageEvent('message', { data: { type: 'amis:resize', data: { height: 400 } } }))
    await flush()
    expect(first.style.height).toBe('400px')
    window.dispatchEvent(new MessageEvent('message', { data: { type: 'webpackOk', data: {} } }))
    await flush()
  })

  it('Log renders array/static source, ANSI colors, line numbers / clear / filter operations and maxLength', async () => {
    const { host } = mount({
      type: 'page',
      data: { logs: ['line-1', 'line-2', '\u001b[31mline-red\u001b[0m'] },
      body: [
        { type: 'log', source: '${logs}', height: 200, operation: ['showLineNumber', 'clear', 'filter'] },
        { type: 'log', source: ['a', 'b', 'c', 'd'], maxLength: 2, autoScroll: false },
        { type: 'log' },
      ],
    })
    await flush()
    const logs = host.querySelectorAll('.vamis-log')
    expect(logs).toHaveLength(3)
    const first = logs[0] as HTMLElement
    expect(first.querySelectorAll('.vamis-log__line')).toHaveLength(3)
    expect((first.querySelector('.vamis-log__body') as HTMLElement).style.height).toBe('200px')
    const red = first.querySelector('.vamis-log__line span span') as HTMLElement
    expect(red?.style.color).toBe('red')
    expect(red?.textContent).toBe('line-red')
    const ops = first.querySelectorAll('.vamis-log__operation > a')
    expect(ops).toHaveLength(2)
    expect(first.querySelector('.vamis-log__filter')).toBeTruthy()
    click(ops[0])
    await flush()
    expect(first.querySelectorAll('.vamis-log__line-number')).toHaveLength(3)
    expect(first.querySelector('.vamis-log__line-number')?.textContent?.trim()).toBe('1')
    const filter = first.querySelector('.vamis-log__filter') as HTMLInputElement
    setInput(filter, 'red')
    await flush()
    const linesAfterFilter = first.querySelectorAll('.vamis-log__line')
    expect(linesAfterFilter).toHaveLength(1)
    expect(linesAfterFilter[0].querySelector('.vamis-log__line-highlight')?.textContent).toBe('red')
    setInput(filter, '')
    await flush()
    expect(first.querySelectorAll('.vamis-log__line')).toHaveLength(3)
    click(ops[1])
    await flush()
    expect(first.querySelectorAll('.vamis-log__line')).toHaveLength(0)
    const second = logs[1] as HTMLElement
    // Amis addLines 的 maxLength 只裁剪旧日志；单次整块写入 4 行时全部保留。
    expect(second.querySelectorAll('.vamis-log__line')).toHaveLength(4)
    expect(second.textContent).toContain('a')
    expect(second.textContent).toContain('d')
    expect(logs[2].textContent).toContain('需要配置 Source')
  })

  it('Markdown renders markdown-it HTML, linkify, options, html5 video and remote src', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: '## Remote title\n\ncontent' }))
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'markdown', value: '# title\n markdown **text**' },
        { type: 'markdown', value: '![demo](https://example.com/a.mp4)\n\nhttp://www.github.com/\n\n| a | b |\n| - | - |\n| 1 | 2 |' },
        { type: 'markdown', value: '<b>raw</b>\nline', options: { html: true, breaks: true, linkify: false } },
        { type: 'markdown', value: '<b>raw</b>\nline' },
        { type: 'markdown', src: '/api/mock2/markdown' },
        { type: 'markdown', name: 'md' },
      ],
    }, { md: '## Variable\n\nText' }, { fetcher: fetcher as any })
    await flush()
    await waitFor(() => host.textContent?.includes('Remote title') === true)
    const marks = host.querySelectorAll('.vamis-markdown')
    expect(marks).toHaveLength(6)
    expect(marks[0].querySelector('.markdown-body')).toBeTruthy()
    expect(marks[0].querySelector('h1')?.textContent).toBe('title')
    expect(marks[0].querySelector('strong')?.textContent).toBe('text')
    expect(marks[0].querySelector('.markdown-body [data-testid]')).toBeNull()
    const video = marks[1].querySelector('video') as HTMLVideoElement
    expect(video).toBeTruthy()
    expect(video.getAttribute('src')).toBe('https://example.com/a.mp4')
    expect(video.hasAttribute('controls')).toBe(true)
    expect([...marks[1].querySelectorAll('p a')].map((a) => a.getAttribute('href'))).toContain('http://www.github.com/')
    expect(marks[1].querySelector('table td')?.textContent).toBe('1')
    expect(marks[2].querySelector('b')?.textContent).toBe('raw')
    expect(marks[2].querySelector('br')).toBeTruthy()
    expect(marks[3].querySelector('b')).toBeNull()
    expect(marks[3].textContent).toContain('<b>raw</b>')
    expect(fetcher).toHaveBeenCalled()
    expect(marks[4].querySelector('h2')?.textContent).toBe('Remote title')
    expect(marks[5].querySelector('h2')?.textContent).toBe('Variable')
  })

  it('SearchBox renders input/button, emits change/search/focus/blur, mini expand/cancel, clearable and disabled', async () => {
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'search-box', name: 'keywords', clearable: true,
          onEvent: {
            change: { actions: [{ actionType: 'toast', args: { msg: 'change:${value}' } }] },
            search: { actions: [{ actionType: 'toast', args: { msg: 'search:${keywords}' } }] },
            focus: { actions: [{ actionType: 'toast', args: { msg: 'focus' } }] },
            blur: { actions: [{ actionType: 'toast', args: { msg: 'blur' } }] },
          },
        },
        { type: 'search-box', name: 'q2', mini: true },
        { type: 'search-box', name: 'q3', enhance: true },
        { type: 'search-box', name: 'q4', disabled: true },
        { type: 'search-box', name: 'q5', value: 'abc', clearable: true },
      ],
    }, undefined, { notify })
    await flush()
    const boxes = host.querySelectorAll('.vamis-searchbox')
    expect(boxes).toHaveLength(5)
    const first = boxes[0] as HTMLElement
    expect(first.classList.contains('is-active')).toBe(true)
    expect(first.querySelector('input')?.getAttribute('placeholder')).toBe('请输入')
    const input = first.querySelector('input') as HTMLInputElement
    setInput(input, 'abc')
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'change:abc')).toBe(true)
    expect(first.querySelector('.vamis-searchbox__clearable')).toBeTruthy()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'search:abc')).toBe(true)
    input.dispatchEvent(new FocusEvent('focus'))
    input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 'focus')).toBe(true)
    expect(notify.mock.calls.some((c) => c[1] === 'blur')).toBe(true)
    click(first.querySelector('.vamis-searchbox__search-btn'))
    await flush()
    click(first.querySelector('.vamis-searchbox__clearable'))
    await flush()
    expect(input.value).toBe('')
    const mini = boxes[1] as HTMLElement
    expect(mini.querySelector('input')).toBeTruthy()
    expect(mini.classList.contains('is-active')).toBe(false)
    expect(mini.querySelector('.vamis-searchbox__active-btn')).toBeTruthy()
    click(mini.querySelector('.vamis-searchbox__active-btn'))
    await flush()
    expect(mini.querySelector('input')).toBeTruthy()
    expect(mini.classList.contains('is-active')).toBe(true)
    expect(mini.querySelector('.vamis-searchbox__cancel-btn')).toBeTruthy()
    expect(mini.querySelector('.vamis-searchbox__search-btn')).toBeNull()
    click(mini.querySelector('.vamis-searchbox__cancel-btn'))
    await flush()
    expect(mini.querySelector('.vamis-searchbox__active-btn')).toBeTruthy()
    expect((boxes[2] as HTMLElement).classList.contains('vamis-searchbox--enhance')).toBe(true)
    const disabled = boxes[3] as HTMLElement
    expect(disabled.classList.contains('is-disabled')).toBe(true)
    expect((disabled.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    const last = boxes[4] as HTMLElement
    expect((last.querySelector('input') as HTMLInputElement).value).toBe('abc')
    expect(last.querySelector('.vamis-searchbox__clearable')).toBeTruthy()
  })

  it('SearchBox searchImediately debounces 250ms, clear action and setValue via componentId work', async () => {
    vi.useFakeTimers()
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'search-box', name: 'kw', id: 'sb1', searchImediately: true,
          onEvent: { search: { actions: [{ actionType: 'toast', args: { msg: 's:${kw}' } }] }, change: { actions: [] } },
        },
        { type: 'button', label: 'clear', onEvent: { click: { actions: [{ actionType: 'clear', componentId: 'sb1' }] } } },
        { type: 'button', label: 'set', onEvent: { click: { actions: [{ actionType: 'setValue', componentId: 'sb1', args: { value: 'from-action' } }] } } },
      ],
    }, undefined, { notify })
    await flush()
    const input = host.querySelector('.vamis-searchbox input') as HTMLInputElement
    setInput(input, 'xy')
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 's:xy')).toBe(false)
    vi.advanceTimersByTime(260)
    await flush()
    expect(notify.mock.calls.some((c) => c[1] === 's:xy')).toBe(true)
    const buttons = host.querySelectorAll('button')
    click(buttons[1])
    await flush()
    expect(input.value).toBe('from-action')
    click(buttons[0])
    await flush()
    expect(input.value).toBe('')
  })
})
