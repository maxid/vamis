// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []

afterEach(async () => {
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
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
  options: { data?: Record<string, unknown>; locale?: string } = {},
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
    { notify: () => {} },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-DispCard runtime i18n, host overrides and locale switching', () => {
  it('localizes Card drag title with updateProps switching, host preset priority and late override', async () => {
    const card = mount({ type: 'card', title: 'T', dragging: true }, { locale: 'zh-CN' })
    await flush()
    const title = () => card.host.querySelector('.vamis-card-drag')?.getAttribute('title')
    expect(title()).toBe('拖动排序')
    card.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(title()).toBe('Drag to sort')
    card.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(title()).toBe('拖动排序')

    try {
      registerLocale('zh-CN', { 'Card.runtime.dragSort': 'HOST_CARD_DRAG' })
      const preset = mount({ type: 'card', title: 'T', dragging: true }, { locale: 'zh-CN' })
      await flush()
      expect(preset.host.querySelector('.vamis-card-drag')?.getAttribute('title')).toBe('HOST_CARD_DRAG')
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.querySelector('.vamis-card-drag')?.getAttribute('title')).toBe('Drag to sort')
      extendLocale('en-US', { 'Card.runtime.dragSort': 'LATE_CARD_DRAG' })
      preset.scoped.updateProps({ locale: 'zh-CN' })
      await flush()
      preset.scoped.updateProps({ locale: 'en-US' })
      await flush()
      expect(preset.host.querySelector('.vamis-card-drag')?.getAttribute('title')).toBe('LATE_CARD_DRAG')
    } finally {
      registerLocale('zh-CN', { 'Card.runtime.dragSort': '拖动排序' })
      registerLocale('en-US', { 'Card.runtime.dragSort': 'Drag to sort' })
    }
  })

  it('localizes Cards runtime tips, buttons and placeholder on one mounted instance with host preset priority', async () => {
    const messages: string[] = []
    const quick = mount(
      {
        type: 'page',
        body: [
          {
            type: 'cards',
            id: 'cards-i18n',
            source: '$items',
            selectable: true,
            multiple: true,
            checkAll: true,
            card: {
              header: { title: '${name}' },
              body: [{ type: 'input-text', name: 'name', label: 'Name' }],
            },
          },
          {
            type: 'button',
            label: '拖拽',
            onEvent: { click: { actions: [{ componentId: 'cards-i18n', actionType: 'initDrag' }] } },
          },
        ],
      },
      { data: { items: [{ id: 1, name: 'Ada' }] }, locale: 'zh-CN' },
    )
    await flush()
    const selectAll = () =>
      Array.from(quick.host.querySelectorAll<HTMLButtonElement>('.vamis-cards-toolbar button')).find(
        (button) => button.textContent?.trim() === '全选' || button.textContent?.trim() === 'Select all',
      )
    expect(selectAll()?.getAttribute('title')).toBe('切换全选')

    const input = quick.host.querySelector<HTMLInputElement>('.vamis-cards-item input')!
    setInputValue(input, 'Ada2')
    await flush()
    const tip = () => quick.host.querySelector('.vamis-cards-title')?.textContent || ''
    expect(tip()).toContain('当前有 1 条记录修改了内容, 但并没有提交。请选择:')
    const buttons = () => Array.from(quick.host.querySelectorAll<HTMLButtonElement>('.vamis-cards-title button'))
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['提交', '放弃'])

    quick.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(tip()).toContain('1 record(s) have unsaved changes. Choose:')
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Submit', 'Discard'])
    expect(selectAll()?.textContent?.trim()).toBe('Select all')
    expect(selectAll()?.getAttribute('title')).toBe('Toggle select all')

    quick.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(tip()).toContain('当前有 1 条记录修改了内容')
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['提交', '放弃'])
    expect(selectAll()?.textContent?.trim()).toBe('全选')

    // drag tip: trigger initDrag via real button click
    const trigger = Array.from(quick.host.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.trim() === '拖拽',
    )!
    trigger.click()
    await flush()
    expect(quick.host.querySelector('.vamis-cards-dragTip')?.textContent).toBe('请拖动顶部的按钮进行排序')
    quick.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(quick.host.querySelector('.vamis-cards-dragTip')?.textContent).toBe('Drag the top buttons to reorder')

    // placeholder switching
    const empty = mount({ type: 'cards', source: '$items', card: { title: 'x' } }, { data: { items: [] }, locale: 'zh-CN' })
    await flush()
    expect(empty.host.querySelector('.vamis-cards-placeholder')?.textContent).toBe('暂无数据')
    empty.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(empty.host.querySelector('.vamis-cards-placeholder')?.textContent).toBe('No data')
    const custom = mount(
      { type: 'cards', source: '$items', placeholder: '空列表', card: { title: 'x' } },
      { data: { items: [] }, locale: 'en-US' },
    )
    await flush()
    expect(custom.host.querySelector('.vamis-cards-placeholder')?.textContent).toBe('空列表')

    // host preset wins over cover:false registration
    try {
      registerLocale('zh-CN', { 'Cards.runtime.submit': '保存它' })
      const preset = mount(
        {
          type: 'cards',
          source: '$items',
          card: { body: [{ type: 'input-text', name: 'name', label: 'Name' }] },
        },
        { data: { items: [{ id: 1, name: 'Ada' }] }, locale: 'zh-CN' },
      )
      await flush()
      setInputValue(preset.host.querySelector<HTMLInputElement>('.vamis-cards-item input')!, 'Ada2')
      await flush()
      const submit = Array.from(preset.host.querySelectorAll<HTMLButtonElement>('.vamis-cards-title button'))[0]
      expect(submit?.textContent?.trim()).toBe('保存它')
      messages.length = 0
      expect(messages).toEqual([])
    } finally {
      registerLocale('zh-CN', { 'Cards.runtime.submit': '提交' })
    }
  })

  it('localizes Each and List placeholder and List drag copy on one mounted instance', async () => {
    const each = mount({ type: 'each', value: [], items: { type: 'tpl', tpl: 'x' } }, { locale: 'zh-CN' })
    await flush()
    expect(each.host.querySelector('.vamis-each__placeholder')?.textContent).toBe('暂无数据')
    each.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(each.host.querySelector('.vamis-each__placeholder')?.textContent).toBe('No data')
    each.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(each.host.querySelector('.vamis-each__placeholder')?.textContent).toBe('暂无数据')
    const eachCustom = mount(
      { type: 'each', value: [], items: { type: 'tpl', tpl: 'x' }, placeholder: '空集合' },
      { locale: 'en-US' },
    )
    await flush()
    expect(eachCustom.host.querySelector('.vamis-each__placeholder')?.textContent).toBe('空集合')

    const list = mount(
      {
        type: 'page',
        body: [
          { type: 'list', id: 'list-i18n', source: '$items', listItem: { title: '${name}' } },
          {
            type: 'button',
            label: '拖拽',
            onEvent: { click: { actions: [{ componentId: 'list-i18n', actionType: 'initDrag' }] } },
          },
        ],
      },
      { data: { items: [] }, locale: 'zh-CN' },
    )
    await flush()
    expect(list.host.querySelector('.vamis-list__empty')?.textContent).toBe('暂无数据')
    list.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(list.host.querySelector('.vamis-list__empty')?.textContent).toBe('No data')

    const withRows = mount(
      {
        type: 'page',
        body: [
          { type: 'list', id: 'list-i18n-2', source: '$items', listItem: { title: '${name}' } },
          {
            type: 'button',
            label: '拖拽',
            onEvent: { click: { actions: [{ componentId: 'list-i18n-2', actionType: 'initDrag' }] } },
          },
        ],
      },
      { data: { items: [{ name: 'Ada' }] }, locale: 'zh-CN' },
    )
    await flush()
    Array.from(withRows.host.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.trim() === '拖拽')!
      .click()
    await flush()
    expect(withRows.host.querySelector('.vamis-list__drag-tip')?.textContent).toBe('请拖动左边的按钮进行排序')
    expect(withRows.host.querySelector('.vamis-list__drag')?.getAttribute('title')).toBe('拖动排序')
    withRows.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(withRows.host.querySelector('.vamis-list__drag-tip')?.textContent).toBe('Drag the left buttons to reorder')
    expect(withRows.host.querySelector('.vamis-list__drag')?.getAttribute('title')).toBe('Drag to sort')
    withRows.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(withRows.host.querySelector('.vamis-list__drag-tip')?.textContent).toBe('请拖动左边的按钮进行排序')
  })

  it('lets VamisRoot translate override Card/Cards runtime copy and falls back to built-in locales', async () => {
    const rootHost = document.createElement('div')
    document.body.appendChild(rootHost)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: {
                type: 'page',
                body: [{ type: 'card', title: 'T', dragging: true }],
              },
              locale: 'zh-CN',
              translate: (key: string) => (key === 'Card.runtime.dragSort' ? 'ROOT_CARD_DRAG' : key),
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    expect(rootHost.querySelector('.vamis-card-drag')?.getAttribute('title')).toBe('ROOT_CARD_DRAG')

    const enHost = document.createElement('div')
    document.body.appendChild(enHost)
    const enApp = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'each', value: [], items: { type: 'tpl', tpl: 'x' } },
              locale: 'en-US',
            })
        },
      }),
    )
    enApp.mount(enHost)
    rootMounts.push({ unmount: () => enApp.unmount(), remove: () => enHost.remove() })
    await flush()
    expect(enHost.querySelector('.vamis-each__placeholder')?.textContent).toBe('No data')

    const zhHost = document.createElement('div')
    document.body.appendChild(zhHost)
    const zhApp = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'list', source: '$items', listItem: { title: '${name}' } },
              data: { items: [] },
              locale: 'zh-CN',
              translate: (key: string) => (key === 'placeholder.noData' ? 'ROOT_NO_DATA' : key),
            })
        },
      }),
    )
    zhApp.mount(zhHost)
    rootMounts.push({ unmount: () => zhApp.unmount(), remove: () => zhHost.remove() })
    await flush()
    expect(zhHost.querySelector('.vamis-list__empty')?.textContent).toBe('ROOT_NO_DATA')
  })
})
