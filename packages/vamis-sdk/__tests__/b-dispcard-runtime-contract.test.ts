// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface CapturedEvent {
  kind: 'event'
  type: string
  native?: string
  data: Record<string, any>
}

interface CapturedFlow {
  kind: 'flow'
  msg?: string
}

const captured: Array<CapturedEvent | CapturedFlow> = []
const eventsOf = () => captured.filter((item): item is CapturedEvent => item.kind === 'event')
const flowsOf = () => captured.filter((item): item is CapturedFlow => item.kind === 'flow')

registerAction('bDispCardCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    kind: 'event',
    type: event.type,
    native: event.context?.nativeEvent?.type,
    data: { ...((event.data || {}) as Record<string, any>) },
  })
})

registerAction('bDispCardPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

registerAction('bDispCardFlow', (action, _ctx) => {
  captured.push({ kind: 'flow', msg: (action as Record<string, any>).msg })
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

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; locale?: string; notify?: (level: string, msg: string) => void } = {},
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
    { notify: options.notify || (() => {}) },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

const HOST = ['click', 'mouseenter', 'mouseleave']
const EVENT_ACTIONS = (names: string[]) =>
  Object.fromEntries(names.map((name) => [name, { actions: [{ actionType: 'bDispCardCapture' }] }]))

function buttonByLabel(host: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
    (button) => button.textContent?.trim() === label,
  )
  if (!found) throw new Error(`Button not found: ${label}`)
  return found
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-DispCard runtime contract: card / cards / carousel', () => {
  it('Card renders header/media/actions, dispatches host events once and supports selection and itemAction', async () => {
    const messages: string[] = []
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'card',
            id: 'card-svc',
            title: '卡片 ${name}',
            subTitle: '副标题',
            description: '描述',
            avatar: '/a.png',
            avatarText: '卡',
            highlight: true,
            body: '正文',
            secondary: '次要',
            media: { type: 'image', url: '/m.png', position: 'top' },
            actions: [{ type: 'button', label: '操作' }],
            dragging: true,
            onEvent: EVENT_ACTIONS(HOST),
          },
        ],
      },
      { data: { name: 'Alice' }, locale: 'zh-CN', notify: (_level, msg) => messages.push(msg) },
    )
    await flush()
    const card = host.querySelector<HTMLElement>('.vamis-card')!
    expect(card).toBeTruthy()
    expect(card.textContent).toContain('卡片 Alice')
    expect(card.textContent).toContain('副标题')
    expect(card.textContent).toContain('描述')
    expect(card.textContent).toContain('正文')
    expect(card.textContent).toContain('次要')
    expect(card.textContent).toContain('操作')
    expect(card.querySelector('.vamis-card-media-img')?.getAttribute('src')).toBe('/m.png')
    expect(card.querySelector('.vamis-card-drag')?.getAttribute('title')).toBe('拖动排序')
    expect(card.querySelector('.vamis-card-highlight')).toBeTruthy()

    const wrapper = card.closest('.vamis-node')!
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
    ])
    expect(eventsOf()[0].data.name).toBe('Alice')

    captured.length = 0
    card.click()
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['click'])
    expect(eventsOf()[0].native).toBe('click')
    expect(eventsOf()[0].data.name).toBe('Alice')

    // standalone selection
    const standalone = mount({
      type: 'card',
      title: '可选卡片',
      selectable: true,
      checkOnItemClick: true,
      checkable: true,
    })
    await flush()
    const selectableCard = standalone.host.querySelector<HTMLElement>('.vamis-card')!
    expect(selectableCard.classList.contains('is-checked')).toBe(false)
    selectableCard.click()
    await flush()
    expect(selectableCard.classList.contains('is-checked')).toBe(true)

    // itemAction runs and host click still fires once
    captured.length = 0
    messages.length = 0
    const actionMount = mount(
      {
        type: 'card',
        title: '动作卡片',
        itemAction: { actionType: 'toast', msg: 'card-click:${name}' },
        onEvent: { click: { actions: [{ actionType: 'bDispCardCapture' }] } },
      },
      { data: { name: 'Ada' }, notify: (_level, msg) => messages.push(msg) },
    )
    await flush()
    actionMount.host.querySelector<HTMLElement>('.vamis-card')!.click()
    await flush()
    expect(messages).toContain('card-click:Ada')
    expect(eventsOf().map((item) => item.type)).toEqual(['click'])
    expect(eventsOf()[0].native).toBe('click')
  })

  it('Cards dispatches selected/selectedChange/rowClick/quickEditSubmit once with truthful payloads', async () => {
    const messages: string[] = []
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'cards',
            id: 'cards-svc',
            source: '$items',
            selectable: true,
            multiple: true,
            checkAll: true,
            columnsCount: 3,
            card: { header: { title: '${name}' } },
            onEvent: EVENT_ACTIONS(['selected', 'selectedChange', 'rowClick', 'quickEditSubmit', ...HOST]),
          },
        ],
      },
      { data: { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] }, notify: (_l, m) => messages.push(m) },
    )
    await flush()
    expect(host.querySelectorAll('.vamis-cards-item')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-card-title')[0]?.textContent).toBe('Ada')

    const firstCheck = host.querySelector<HTMLElement>('.vamis-cards-item [data-slot="checkbox"]')!
    firstCheck.click()
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['selectedChange', 'selected'])
    expect(eventsOf()[0].data.item).toMatchObject({ id: 1, name: 'Ada' })
    expect(eventsOf()[1].data.selectItems).toHaveLength(1)
    expect(eventsOf()[1].data.unSelectItems).toHaveLength(1)

    captured.length = 0
    host.querySelector<HTMLElement>('.vamis-card')!.click()
    await flush()
    const rowClick = eventsOf().filter((item) => item.type === 'rowClick')
    expect(rowClick).toHaveLength(1)
    expect(rowClick[0].data.item).toMatchObject({ id: 1, name: 'Ada' })
    expect(rowClick[0].data.index).toBe(0)
    expect(rowClick[0].native).toBe('click')
    expect(eventsOf().filter((item) => item.type === 'click')).toHaveLength(1)

    // quick edit: card body input change marks one row modified, submit fires quickEditSubmit
    captured.length = 0
    const quick = mount(
      {
        type: 'page',
        body: [
          {
            type: 'cards',
            source: '$items',
            selectable: true,
            card: {
              header: { title: '${name}' },
              body: [{ type: 'input-text', name: 'name', label: 'Name' }],
            },
            onEvent: EVENT_ACTIONS(['quickEditSubmit']),
          },
        ],
      },
      { data: { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] } },
    )
    await flush()
    const input = quick.host.querySelector<HTMLInputElement>('.vamis-cards-item input')!
    expect(input).toBeTruthy()
    setInputValue(input, 'Ada2')
    await flush()
    expect(quick.host.querySelector('.vamis-cards-title')?.textContent).toContain('修改了内容')
    const submit = quick.host.querySelector<HTMLButtonElement>('.vamis-cards-title button')!
    submit.click()
    await flush()
    const quickEvents = eventsOf().filter((item) => item.type === 'quickEditSubmit')
    expect(quickEvents).toHaveLength(1)
    const payload = quickEvents[0].data
    expect(payload.rows[0].name).toBe('Ada2')
    expect(payload.indexes).toEqual([0])
    expect(payload.rowsOrigin[0].name).toBe('Ada')
    expect(payload.rowsDiff[0]).toEqual({ name: 'Ada2' })
    expect(payload.unModifiedItems[0].name).toBe('Bob')
  })

  it('Cards doc actions select/selectAll/clearAll/initDrag/cancelDrag/setValue work through scoped componentId', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'cards',
          id: 'cards-act',
          source: '$items',
          selectable: true,
          multiple: true,
          card: { header: { title: '${name}' } },
        },
        {
          type: 'button-toolbar',
          buttons: [
            { type: 'button', label: '全选', onEvent: { click: { actions: [{ componentId: 'cards-act', actionType: 'selectAll' }] } } },
            { type: 'button', label: '清空', onEvent: { click: { actions: [{ componentId: 'cards-act', actionType: 'clearAll' }] } } },
            { type: 'button', label: '选第二', onEvent: { click: { actions: [{ componentId: 'cards-act', actionType: 'select', args: { index: '1' } }] } } },
            { type: 'button', label: '改值', onEvent: { click: { actions: [{ componentId: 'cards-act', actionType: 'setValue', args: { value: { items: [{ id: 9, name: 'Zoe' }] } } }] } } },
            { type: 'button', label: '拖拽', onEvent: { click: { actions: [{ componentId: 'cards-act', actionType: 'initDrag' }] } } },
            { type: 'button', label: '取消拖拽', onEvent: { click: { actions: [{ componentId: 'cards-act', actionType: 'cancelDrag' }] } } },
          ],
        },
      ],
    }, { data: { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] } })
    await flush()
    const cards = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-cards-item'))
    buttonByLabel(host, '全选').click(); await flush()
    expect(cards().every((el) => el.querySelector('.vamis-card')?.classList.contains('is-checked'))).toBe(true)
    buttonByLabel(host, '清空').click(); await flush()
    expect(cards().every((el) => !el.querySelector('.vamis-card')?.classList.contains('is-checked'))).toBe(true)
    buttonByLabel(host, '选第二').click(); await flush()
    expect(cards()[0].querySelector('.vamis-card')?.classList.contains('is-checked')).toBe(false)
    expect(cards()[1].querySelector('.vamis-card')?.classList.contains('is-checked')).toBe(true)
    buttonByLabel(host, '拖拽').click(); await flush()
    expect(host.querySelector('.vamis-cards-dragTip')).toBeTruthy()
    buttonByLabel(host, '取消拖拽').click(); await flush()
    expect(host.querySelector('.vamis-cards-dragTip')).toBeNull()
    buttonByLabel(host, '改值').click(); await flush()
    expect(cards()).toHaveLength(1)
    expect(host.querySelector('.vamis-card-title')?.textContent).toBe('Zoe')
  })

  it('Carousel emits change with index payload, honors prevented and actions, and dispatches host events', async () => {
    const dots = (host: HTMLElement) => Array.from(host.querySelectorAll<HTMLElement>('.vamis-carousel__dot'))
    const { host } = mount({
      type: 'carousel',
      options: [{ image: '/a.png' }, { image: '/b.png' }],
      auto: false,
      onEvent: EVENT_ACTIONS(['change']),
    })
    await flush()
    expect(host.querySelectorAll('.vamis-carousel__dot')).toHaveLength(2)
    expect(host.querySelector('.vamis-carousel__item.in img')?.getAttribute('src')).toBe('/a.png')
    dots(host)[1].click()
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['change'])
    expect(eventsOf()[0].native).toBeUndefined()
    expect(eventsOf()[0].data.activeIndex).toBe(1)
    expect(eventsOf()[0].data.prevIndex).toBe(0)
    expect(dots(host)[1].classList.contains('is-active')).toBe(true)

    // prevented blocks the slide
    captured.length = 0
    const prevented = mount({
      type: 'carousel',
      options: [{ image: '/a.png' }, { image: '/b.png' }],
      auto: false,
      onEvent: { change: { actions: [{ actionType: 'bDispCardCapture' }, { actionType: 'bDispCardPrevent' }] } },
    })
    await flush()
    dots(prevented.host)[1].click()
    await flush()
    expect(eventsOf()).toHaveLength(1)
    expect(dots(prevented.host)[0].classList.contains('is-active')).toBe(true)

    // actions next/prev/goto-image through componentId
    captured.length = 0
    const actions = mount({
      type: 'page',
      body: [
        {
          type: 'carousel',
          id: 'carousel-svc',
          options: [{ image: '/a.png' }, { image: '/b.png' }, { image: '/c.png' }],
          auto: false,
          onEvent: EVENT_ACTIONS(['change']),
        },
        {
          type: 'button-toolbar',
          buttons: [
            { type: 'button', label: '下一张', onEvent: { click: { actions: [{ componentId: 'carousel-svc', actionType: 'next' }] } } },
            { type: 'button', label: '上一张', onEvent: { click: { actions: [{ componentId: 'carousel-svc', actionType: 'prev' }] } } },
            { type: 'button', label: '第三张', onEvent: { click: { actions: [{ componentId: 'carousel-svc', actionType: 'goto-image', args: { activeIndex: 3 } }] } } },
          ],
        },
      ],
    })
    await flush()
    buttonByLabel(actions.host, '下一张').click(); await flush()
    expect(eventsOf().map((item) => [item.data.activeIndex, item.data.prevIndex])).toEqual([[2, 0]])
    buttonByLabel(actions.host, '上一张').click(); await flush()
    expect(eventsOf().map((item) => [item.data.activeIndex, item.data.prevIndex])).toEqual([[2, 0], [1, 1]])
    buttonByLabel(actions.host, '第三张').click(); await flush()
    expect(eventsOf().map((item) => [item.data.activeIndex, item.data.prevIndex])).toEqual([[2, 0], [1, 1], [2, 0]])

    // host mouse events on outer wrapper
    captured.length = 0
    const hover = mount({
      type: 'carousel',
      options: [{ image: '/a.png' }],
      auto: false,
      onEvent: EVENT_ACTIONS(HOST),
    })
    await flush()
    const wrapper = hover.host.querySelector('.vamis-carousel')!.closest('.vamis-node')!
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
    ])
  })
})

describe('B-DispCard runtime contract: each / grid-nav / list', () => {
  it('Each renders loop rows with index/item variables, placeholder and dispatches host events', async () => {
    const { host } = mount(
      {
        type: 'each',
        value: [{ name: 'Ada' }, { name: 'Kate' }],
        items: [{ type: 'tpl', tpl: '${index}:${item.name}' }],
        onEvent: EVENT_ACTIONS(HOST),
      },
      { data: { root: 'v' } },
    )
    await flush()
    const each = host.querySelector<HTMLElement>('.vamis-each')!
    expect(each.textContent).toContain('0:Ada')
    expect(each.textContent).toContain('1:Kate')
    const wrapper = each.closest('.vamis-node')!
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])

    const empty = mount({ type: 'each', value: [], items: { type: 'tpl', tpl: 'x' } })
    await flush()
    expect(empty.host.querySelector('.vamis-each__placeholder')?.textContent).toBe('暂无数据')
    const custom = mount({ type: 'each', value: [], items: { type: 'tpl', tpl: 'x' }, placeholder: '空' })
    await flush()
    expect(custom.host.querySelector('.vamis-each__placeholder')?.textContent).toBe('空')
  })

  it('GridNav renders items with layout styles, runs item clickAction and dispatches host events', async () => {
    const { host } = mount(
      {
        type: 'grid-nav',
        options: [
          { icon: '/a.png', text: 'A', clickAction: { actionType: 'bDispCardFlow', msg: 'ITEM_A' } },
          { icon: '/b.png', text: 'B', clickAction: { actionType: 'bDispCardFlow', msg: 'ITEM_B' } },
        ],
        columnNum: 3,
        gutter: 10,
        square: true,
        border: true,
        center: false,
        reverse: true,
        direction: 'horizontal',
        iconRatio: 40,
        onEvent: EVENT_ACTIONS(HOST),
      },
      { data: { page: 1 } },
    )
    await flush()
    const root = host.querySelector<HTMLElement>('.vamis-grid-nav')!
    expect(root).toBeTruthy()
    expect(root.style.paddingLeft).toBe('10px')
    const items = Array.from(host.querySelectorAll<HTMLElement>('.vamis-grid-nav__item'))
    expect(items).toHaveLength(2)
    expect(items[0].style.flexBasis).toBe('33.333333333333336%')
    expect(items[0].style.paddingTop).toBe('33.333333333333336%')
    expect(items[0].textContent).toContain('A')
    const content = host.querySelector<HTMLElement>('.vamis-grid-nav__content')!
    expect(content.classList.contains('vamis-grid-nav__content--horizontal')).toBe(true)
    expect(content.classList.contains('vamis-grid-nav__content--reverse')).toBe(true)
    expect(content.classList.contains('vamis-grid-nav__content--center')).toBe(false)
    expect(content.querySelector('img')?.style.width).toBe('40%')
    content.click()
    await flush()
    expect(flowsOf().map((item) => item.msg)).toEqual(['ITEM_A'])
    expect(eventsOf().map((item) => item.type)).toEqual(['click'])
    expect(eventsOf()[0].native).toBe('click')

    captured.length = 0
    const wrapper = root.closest('.vamis-node')!
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
    ])
  })

  it('List dispatches itemClick once with row payload, falls back to itemAction, selects and handles index bar', async () => {
    const messages: string[] = []
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'list',
            id: 'list-svc',
            source: '$items',
            selectable: true,
            multiple: true,
            listItem: { title: '${name}' },
            itemAction: { actionType: 'toast', msg: 'row:${name}' },
            onEvent: EVENT_ACTIONS(['itemClick', ...HOST]),
          },
        ],
      },
      { data: { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] }, notify: (_l, m) => messages.push(m) },
    )
    await flush()
    const rows = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-list__item'))
    expect(rows()).toHaveLength(2)
    rows()[0].click()
    await flush()
    const itemClicks = eventsOf().filter((item) => item.type === 'itemClick')
    expect(itemClicks).toHaveLength(1)
    expect(itemClicks[0].native).toBe('click')
    expect(itemClicks[0].data.item.data).toMatchObject({ id: 1, name: 'Ada' })
    expect(itemClicks[0].data.item.index).toBe(0)
    expect(itemClicks[0].data.index).toBe(0)
    expect(eventsOf().filter((item) => item.type === 'click')).toHaveLength(1)
    expect(messages.some((msg) => msg.startsWith('row:'))).toBe(false)

    // itemAction when no itemClick listener
    captured.length = 0
    messages.length = 0
    const withAction = mount(
      {
        type: 'list',
        source: '$items',
        listItem: { title: '${name}' },
        itemAction: { actionType: 'toast', msg: 'row:${name}' },
      },
      { data: { items: [{ id: 1, name: 'Ada' }] }, notify: (_l, m) => messages.push(m) },
    )
    await flush()
    withAction.host.querySelector<HTMLElement>('.vamis-list__item')!.click()
    await flush()
    expect(messages).toContain('row:Ada')

    // selection + component actions + index bar
    captured.length = 0
    const interactive = mount(
      {
        type: 'page',
        body: [
          {
            type: 'list',
            id: 'list-act',
            source: '$items',
            selectable: true,
            multiple: true,
            showIndexBar: true,
            indexField: 'name',
            listItem: { title: '${name}' },
          },
          {
            type: 'button-toolbar',
            buttons: [
              { type: 'button', label: '全选', onEvent: { click: { actions: [{ componentId: 'list-act', actionType: 'selectAll' }] } } },
              { type: 'button', label: '清空', onEvent: { click: { actions: [{ componentId: 'list-act', actionType: 'clearAll' }] } } },
              { type: 'button', label: '改值', onEvent: { click: { actions: [{ componentId: 'list-act', actionType: 'setValue', args: { value: { name: 'Zoe' }, index: '0' } }] } } },
              { type: 'button', label: '拖拽', onEvent: { click: { actions: [{ componentId: 'list-act', actionType: 'initDrag' }] } } },
              { type: 'button', label: '取消拖拽', onEvent: { click: { actions: [{ componentId: 'list-act', actionType: 'cancelDrag' }] } } },
            ],
          },
        ],
      },
      { data: { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] } },
    )
    await flush()
    const listRows = () => Array.from(interactive.host.querySelectorAll<HTMLElement>('.vamis-list__item'))
    expect(interactive.host.querySelectorAll('.vamis-list__index-letter').length).toBe(2)
    expect(Array.from(interactive.host.querySelectorAll('.vamis-list__index-letter')).map((el) => el.textContent?.trim())).toEqual(['A', 'B'])
    const letterB = Array.from(interactive.host.querySelectorAll<HTMLElement>('.vamis-list__index-letter')).find((el) => el.textContent?.trim() === 'B')!
    letterB.click()
    await flush()
    expect(letterB.classList.contains('is-active')).toBe(true)
    buttonByLabel(interactive.host, '全选').click(); await flush()
    expect(listRows().every((row) => row.classList.contains('is-selected'))).toBe(true)
    buttonByLabel(interactive.host, '清空').click(); await flush()
    expect(listRows().every((row) => !row.classList.contains('is-selected'))).toBe(true)
    buttonByLabel(interactive.host, '改值').click(); await flush()
    expect(listRows()[0].textContent).toContain('Zoe')
    buttonByLabel(interactive.host, '拖拽').click(); await flush()
    expect(interactive.host.querySelector('.vamis-list__drag-tip')).toBeTruthy()
    expect(interactive.host.querySelector('.vamis-list__drag')?.getAttribute('title')).toBe('拖动排序')
    buttonByLabel(interactive.host, '取消拖拽').click(); await flush()
    expect(interactive.host.querySelector('.vamis-list__drag-tip')).toBeNull()
    expect(listRows()[1].querySelector('[data-slot="checkbox"]')).toBeTruthy()
    listRows()[1].querySelector<HTMLElement>('[data-slot="checkbox"]')!.click()
    await flush()
    expect(listRows()[1].classList.contains('is-selected')).toBe(true)

    const empty = mount({ type: 'list', source: '$items', listItem: { title: '${name}' } }, { data: { items: [] } })
    await flush()
    expect(empty.host.querySelector('.vamis-list__empty')?.textContent).toBe('暂无数据')
  })
})
