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
  const scoped = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...(env || {}),
  })
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 6) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

async function waitFor(check: () => boolean, timeout = 5000) {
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
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function hover(el: Element) {
  el.dispatchEvent(new MouseEvent('mouseenter'))
}

describe('Icon registerIcon / iconContent / iconfont', () => {
  it('renders Amis registered SVG icons before vendor prefixing', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'icon', icon: 'success' },
        { type: 'icon', icon: 'plus' },
        { type: 'icon', icon: 'prev' },
        { type: 'icon', icon: 'cloud' },
        { type: 'icon', icon: 'heart', vendor: 'iconfont' },
        { type: 'icon', icon: 'far fa-address-book', vendor: '' },
      ],
    })
    await flush()
    expect(host.querySelector('svg.icon.icon-success')).toBeTruthy()
    expect(host.querySelector('svg.icon.icon-plus')).toBeTruthy()
    expect(host.querySelector('svg.icon.icon-prev')).toBeTruthy()
    expect(host.querySelector('i.cloud.fa.fa-cloud') || host.querySelector('i.fa.fa-cloud')).toBeTruthy()
    expect(host.querySelector('i.iconfont.icon-heart')).toBeTruthy()
    expect(host.querySelector('i.far.fa-address-book')).toBeTruthy()
  })

  it('supports the iconContent class hook reading computed content svg', async () => {
    const style = document.createElement('style')
    style.textContent = `.test-icon-content { content: "<svg viewBox='0 0 16 16'><path d='M0 0h16v16H0z'></path></svg>"; }`
    document.head.appendChild(style)
    const { host } = mount({
      type: 'page',
      body: { type: 'icon', iconContent: 'test-icon-content' },
    })
    await flush(10)
    const el = host.querySelector('.test-icon-content')
    expect(el).toBeTruthy()
    await waitFor(() => !!el?.querySelector('svg'))
    style.remove()
  })
})

describe('Status defaults use bundled registerIcon icons', () => {
  it('renders SVG icons, rolling dots, labels and placeholder without host fonts', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'status', value: 1 },
        { type: 'status', value: 0 },
        { type: 'status', value: 'success' },
        { type: 'status', value: 'pending' },
        { type: 'status', value: 'queue' },
        { type: 'status', value: 'schedule' },
        { type: 'status', value: 'fail' },
        { type: 'status', value: 'missing' },
      ],
    })
    await flush()
    const statuses = [...host.querySelectorAll('.vamis-status')]
    expect(statuses).toHaveLength(8)
    expect(statuses[0].querySelector('svg.icon-success')).toBeTruthy()
    expect(statuses[0].textContent?.trim()).toBe('')
    expect(statuses[1].querySelector('svg.icon-fail')).toBeTruthy()
    expect(statuses[2].querySelector('svg.icon-success')).toBeTruthy()
    expect(statuses[2].querySelector('.vamis-status__label')?.textContent).toBe('成功')
    expect(statuses[3].querySelector('i.rolling')).toBeTruthy()
    expect(statuses[3].textContent).toContain('运行中')
    expect(statuses[4].querySelector('svg.icon-warning')).toBeTruthy()
    expect(statuses[5].querySelector('svg.icon-schedule')).toBeTruthy()
    expect(statuses[6].querySelector('svg.icon-fail')).toBeTruthy()
    expect(statuses[7].querySelector('.vamis-status__empty')?.textContent).toBe('-')
  })

  it('keeps source/map/labelMap props working', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'status',
          value: 'unusual',
          source: { unusual: { label: '异常', icon: 'fa fa-times-circle', color: '#ff0000' } },
        },
        { type: 'status', value: '2', map: { '2': 'fa fa-heart' }, labelMap: { '2': '喜欢' } },
      ],
    })
    await flush()
    const [custom, mapped] = [...host.querySelectorAll('.vamis-status')]
    expect(custom.getAttribute('style') || '').toMatch(/#ff0000|rgb\(255, 0, 0\)/i)
    expect(custom.querySelector('i.fa.fa-times-circle')).toBeTruthy()
    expect(custom.textContent).toContain('异常')
    expect(mapped.querySelector('i.fa.fa-heart')).toBeTruthy()
    expect(mapped.textContent).toContain('喜欢')
  })
})

describe('Calendar change/click events and setValue action', () => {
  it('writes date value, dispatches change+click and accepts setValue', async () => {
    const notifies: Array<[string, string]> = []
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'calendar',
            id: 'cal-1',
            value: '1638288000',
            onEvent: {
              change: {
                actions: [{ actionType: 'toast', args: { msg: 'changed:${event.data.value}' } }],
              },
              click: {
                actions: [{ actionType: 'toast', args: { msg: 'clicked:${event.data.value}' } }],
              },
            },
          },
          {
            type: 'button',
            label: '改值',
            onEvent: {
              click: {
                actions: [{ actionType: 'setValue', componentId: 'cal-1', args: { value: '2021-12-21' } }],
              },
            },
          },
        ],
      },
      undefined,
      { notify: (type: string, msg: string) => notifies.push([type, msg]) },
    )
    await flush()
    const day11 = [...host.querySelectorAll('.vamis-cal td')].find(
      (td) => td.textContent?.trim().startsWith('11'),
    ) as HTMLElement | undefined
    expect(day11).toBeTruthy()
    day11!.click()
    await flush()
    expect(host.querySelector('.vamis-cal td.is-active')?.textContent?.trim()).toContain('11')
    const messages = notifies.flat().join(' | ')
    expect(messages).toContain('changed:')
    expect(messages).toContain('clicked:')

    const button = [...host.querySelectorAll('button')].find((el) =>
      (el.textContent || '').includes('改值'),
    ) as HTMLButtonElement
    button.click()
    await flush()
    expect(host.querySelector('.vamis-cal td.is-active')?.textContent?.trim()).toContain('21')
  })
})

describe('Progress circle/dashboard geometry', () => {
  it('renders rc-progress geometry and gapPosition rotations', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'progress', value: 60, mode: 'circle', strokeWidth: 4 },
        { type: 'progress', value: 50, mode: 'dashboard', gapDegree: 75, gapPosition: 'top' },
        { type: 'progress', value: 50, mode: 'dashboard', gapDegree: 75, gapPosition: 'right' },
        { type: 'progress', value: 50, threshold: [{ value: '20%', color: '#ff0000' }], showThresholdText: true },
      ],
    })
    await flush()
    const progs = [...host.querySelectorAll('.vamis-progress')]
    const firstSvg = progs[0].querySelector('svg')!
    expect(firstSvg.getAttribute('viewBox')).toBe('-50 -50 100 100')
    const firstCircles = [...firstSvg.querySelectorAll('circle')]
    expect(firstCircles).toHaveLength(2)
    expect(firstCircles[0].getAttribute('r')).toBe('48')
    expect(firstCircles[0].getAttribute('stroke-width')).toBe('4')
    expect(firstCircles[0].getAttribute('stroke')).toBe('var(--progress-circle-trail)')
    expect(firstSvg.getAttribute('style')).toContain('width: 40px')
    expect(firstCircles[1].getAttribute('opacity')).toBe('1')

    const topSvg = progs[1].querySelector('svg')!
    expect(topSvg.querySelectorAll('circle')[1].getAttribute('style')).toContain('rotate(307.5deg)')
    const rightSvg = progs[2].querySelector('svg')!
    expect(rightSvg.querySelectorAll('circle')[1].getAttribute('style')).toContain('rotate(37.5deg)')

    expect(progs[0].querySelector('.vamis-progress__threshold')).toBeFalsy()
    expect(progs[3].querySelectorAll('.vamis-progress__threshold')).toHaveLength(1)
  })
})

describe('Json mutable / search / path copy / virtualization', () => {
  it('edits, adds and removes values through react-json-view style controls', async () => {
    const { host } = mount({
      type: 'page',
      body: [{ type: 'json', name: 'doc', mutable: true }],
    }, { doc: { a: 1, b: 'x' } })
    await flush()
    const rootNode = host.querySelector('.vamis-json-node') as HTMLElement
    expect(rootNode).toBeTruthy()
    const childA = rootNode.querySelector('.vamis-json-node__children > .vamis-json-node') as HTMLElement
    expect(childA.textContent).toContain('"a"')
    hover(childA)
    await flush()
    ;(childA.querySelector('.vamis-json-node__edit-btn') as HTMLButtonElement).click()
    await flush()
    const textarea = childA.querySelector('.vamis-json-node__edit-input') as HTMLTextAreaElement
    expect(textarea).toBeTruthy()
    setInput(textarea, '42')
    await flush()
    ;(childA.querySelector('.vamis-json-node__edit-check') as HTMLButtonElement).click()
    await flush()
    expect(childA.textContent).toContain('42')

    hover(rootNode)
    await flush()
    ;(rootNode.querySelector('.vamis-json-node__add') as HTMLButtonElement).click()
    await flush()
    const keyInput = rootNode.querySelector('.vamis-json-node__key-modal-input') as HTMLInputElement
    expect(keyInput).toBeTruthy()
    setInput(keyInput, 'newKey')
    keyInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(rootNode.textContent).toContain('"newKey"')

    const childB = [...rootNode.querySelectorAll('.vamis-json-node__children > .vamis-json-node')].find((el) =>
      (el.textContent || '').includes('"b"'),
    ) as HTMLElement
    hover(childB)
    await flush()
    ;(childB.querySelector('.vamis-json-node__remove') as HTMLButtonElement).click()
    await flush()
    expect(rootNode.textContent).not.toContain('"b"')
  })

  it('searches keys/values, auto-expands matches, copies path/value and virtualizes flat large objects', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    const big: Record<string, number> = {}
    for (let i = 0; i < 210; i++) big[`k${i}`] = i
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'json',
          value: { a: 'findme', b: { c: 'hidden' } },
          searchable: true,
          enablePathCopy: true,
          enableClipboard: true,
        },
        { type: 'json', value: big },
      ],
    })
    await flush()
    const first = host.querySelectorAll('.vamis-json')[0] as HTMLElement
    const search = first.querySelector('.vamis-json__search') as HTMLInputElement
    expect(search).toBeTruthy()
    setInput(search, 'findme')
    await flush()
    expect(first.querySelectorAll('.is-matched').length).toBeGreaterThan(0)
    expect(first.querySelector('.vamis-json__search-count')?.textContent?.trim()).toBe('1')

    const scalar = [...first.querySelectorAll('.vamis-json-node__children > .vamis-json-node')].find(
      (el) => (el.textContent || '').includes('"a"'),
    ) as HTMLElement
    hover(scalar)
    await flush()
    ;(scalar.querySelector('.vamis-json-node__copy-path') as HTMLButtonElement).click()
    ;(scalar.querySelector('.vamis-json-node__copy') as HTMLButtonElement).click()
    await flush()
    expect(writeText).toHaveBeenCalledWith('$.a')
    expect(writeText).toHaveBeenCalledWith('findme')

    const second = host.querySelectorAll('.vamis-json')[1] as HTMLElement
    expect(second.querySelector('.vamis-json-node__virtual')).toBeTruthy()
    expect(second.querySelectorAll('.vamis-json-node__virtual-row').length).toBeLessThan(210)
    expect(second.textContent).toContain('210 items')
  })
})

describe('Images full carousel and sortType layouts', () => {
  it('passes hoverMode to thumbs, lays out sortType items and swipes full mode', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'images',
          sortType: 'sm-ss-sss-m',
          width: '200',
          height: '112.5',
          value: [
            { image: 'a.png', title: 'A' },
            { image: 'b.png', title: 'B' },
            { image: 'c.png', title: 'C' },
            { image: 'd.png', title: 'D' },
          ],
        },
        {
          type: 'images',
          displayMode: 'full',
          value: [{ image: 'a.png', title: 'A' }, { image: 'b.png', title: 'B' }, { image: 'c.png', title: 'C' }],
        },
        {
          type: 'images',
          value: [{ image: 'a.png', title: 'A' }],
        },
      ],
    })
    await flush()
    const sortRoot = host.querySelector('.vamis-images__sort') as HTMLElement
    expect(sortRoot).toBeTruthy()
    expect(sortRoot.className).toContain('sm-ss-sss-m')
    const sortItems = [...sortRoot.querySelectorAll(':scope > .vamis-image-field')] as HTMLElement[]
    expect(sortItems).toHaveLength(4)
    expect(sortItems[0].getAttribute('style')).toContain('position: absolute')
    expect(sortItems[0].getAttribute('style')).toContain('height: 112.5px')
    expect(sortItems[0].querySelector('.vamis-image-thumb')?.className).toContain('text-style-4')

    const full = [...host.querySelectorAll('.vamis-images-field')].find((el) =>
      el.classList.contains('is-full'),
    ) as HTMLElement
    expect(full).toBeTruthy()
    expect(full.querySelector('.vamis-images__full-index')?.textContent?.trim()).toBe('1/3')
    full.dispatchEvent(new MouseEvent('mousedown', { clientX: 200, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 100, bubbles: true }))
    await flush()
    expect(
      [...full.querySelectorAll('.vamis-images__full-index')].some(
        (el) => el.textContent?.trim() === '2/3',
      ),
    ).toBe(true)
  })

  it('uses hoverMode mask instead of caption under image', async () => {
    const { host } = mount({
      type: 'page',
      body: { type: 'image', src: 'a.png', title: 'Title', caption: 'Cap', thumbMode: 'cover', hoverMode: 'hover-slide' },
    })
    await flush()
    const thumb = host.querySelector('.vamis-image-thumb') as HTMLElement
    expect(thumb.className).toContain('hover-slide')
    expect(thumb.querySelector('.mask span')?.textContent).toBe('Title')
    expect(host.querySelector('.vamis-image-info')).toBeFalsy()
  })
})

describe('List quick edit and CRUD list-mode linkage', () => {
  it('edits an inline list-item field and submits quick edits', async () => {
    const handler = vi.fn()
    const { host, scoped } = mount({
      type: 'page',
      body: [
        {
          type: 'list',
          id: 'list-qe',
          source: '${items}',
          listItem: {
            type: 'list-item',
            body: [
              { type: 'list-item-field', name: 'name', quickEdit: { mode: 'inline' } },
            ],
          },
          onEvent: { quickEditSubmit: { actions: [{ actionType: 'notify', args: { msg: 'saved:${event.data.rows.length}' } }] } },
        },
      ],
    }, { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] })
    await flush()
    const inputs = [...host.querySelectorAll('.vamis-list-item__body input')] as HTMLInputElement[]
    expect(inputs.length).toBeGreaterThan(0)
    setInput(inputs[0], 'Ada2')
    await flush()
    expect(host.textContent).toContain('修改了内容')
    const listApi = scoped.getComponentByName('list-qe') as { doAction: (action: unknown) => Promise<void> }
    await listApi.doAction({ actionType: 'submitQuickEdit' })
    await flush()
    expect((host.querySelector('.vamis-list-item__body input') as HTMLInputElement).value).toBe('Ada2')
  })

  it('CRUD list mode renders listItem through List and links quickEdit to quickSaveApi', async () => {
    const requests: Array<Record<string, any>> = []
    const fetcher = vi.fn(async (api: any, data: any) => {
      requests.push({ url: api?.url, data })
      if (String(api?.url).includes('save')) {
        return { status: 0, msg: 'ok', data: {} }
      }
      const items = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }]
      return { status: 0, msg: '', data: { items, rows: items, total: 2, count: 2 } }
    })
    const { host, scoped } = mount({
      type: 'crud',
      id: 'crud-list',
      mode: 'list',
      api: '/api/list',
      quickSaveApi: 'post:/api/save',
      syncLocation: false,
      listItem: {
        title: '$name',
        body: [{ type: 'list-item-field', name: 'name', quickEdit: { mode: 'inline' } }],
      },
    }, undefined, { fetcher })
    await flush(10)
    await waitFor(() => host.textContent?.includes('Ada') ?? false)
    expect(host.querySelector('.vamis-list')).toBeTruthy()
    expect(host.querySelector('.vamis-crud-list')).toBeFalsy()
    const input = host.querySelector('.vamis-list-item__body input') as HTMLInputElement
    expect(input).toBeTruthy()
    setInput(input, 'Ada2')
    await flush()
    const crudApi = scoped.getComponentByName('crud-list') as { doAction: (action: unknown) => Promise<void> }
    await crudApi.doAction({ actionType: 'submitQuickEdit' })
    await flush(10)
    const save = requests.find((req) => String(req.url).includes('/api/save'))
    expect(save).toBeTruthy()
    expect(save!.data.rows[0].name).toBe('Ada2')
    expect(save!.data.rowsDiff[0].name).toBe('Ada2')
  })
})

describe('Image gallery aggregation in CRUD table', () => {
  it('opens all rows of an image column when enlargeWithGallary is not false', async () => {
    const items = [
      { id: 1, avatar: 'a.png', title: 'A' },
      { id: 2, avatar: 'b.png', title: 'B' },
    ]
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { items, rows: items, total: 2, count: 2 },
    }))
    const { host } = mount({
      type: 'crud',
      api: '/api/list',
      syncLocation: false,
      columns: [
        { name: 'id', label: 'ID' },
        { name: 'avatar', label: '头像', type: 'image', enlargeAble: true, enlargeWithGallary: true },
      ],
    }, undefined, { fetcher })
    await flush(10)
    await waitFor(() => !!host.querySelector('.vamis-image-overlay__view'))
    expect(host.querySelectorAll('.vamis-image-overlay__view')).toHaveLength(2)
    ;(host.querySelector('.vamis-image-overlay__view') as HTMLElement).click()
    await flush(10)
    expect(document.querySelector('.vamis-image-gallery')).toBeTruthy()
    expect(document.querySelectorAll('.vamis-image-gallery__thumb')).toHaveLength(2)
  })
})
