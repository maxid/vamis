// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ tag: string; value: unknown; native: boolean }> = []

registerAction('bOpt1LsInspect', (action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  events.push({ tag: String((action as { tag?: string }).tag || ''), value: ev?.data?.value, native: !!ev?.context?.nativeEvent })
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

describe('B-Opt1 U5 list-select contract runtime behavior', () => {
  it('renders itemSchema/activeItemSchema templates, toggles values once, skips inner buttons and double-click submits form', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'lsForm',
      actions: [],
      onEvent: { submit: { actions: [{ actionType: 'bOpt1LsInspect', tag: 'formSubmit' }] } },
      body: [
        {
          type: 'list-select',
          id: 'lsCards',
          name: 'item',
          options: [
            { label: '甲', value: 'a', body: '卡片体甲' },
            { label: '乙', value: 'b' },
            { label: '丙', value: 'c', image: 'https://example.com/p.png' },
          ],
          itemClassName: 'biz-item-cls',
          listClassName: 'biz-list-cls',
          submitOnDBClick: false,
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1LsInspect', tag: 'change' }] },
            focus: { actions: [{ actionType: 'bOpt1LsInspect', tag: 'focus' }] },
            click: { actions: [{ actionType: 'bOpt1LsInspect', tag: 'click' }] },
          },
        },
        {
          type: 'list-select',
          name: 'tplItem',
          options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
          itemSchema: { type: 'tpl', tpl: '卡:${label}' },
          activeItemSchema: { type: 'tpl', tpl: '活:${label}' },
        },
        {
          type: 'list-select',
          name: 'btnItem',
          options: [{ label: '丁', value: 'd' }],
          itemSchema: { type: 'button', label: '内嵌按钮文案' },
        },
      ],
    })
    await flush()

    expect(host.querySelector('.biz-list-cls')).toBeTruthy()
    expect(host.querySelector('.biz-item-cls')).toBeTruthy()
    const cards = host.querySelectorAll('.vamis-list-select')[0].querySelectorAll('.vamis-list-select__item')
    expect(cards).toHaveLength(3)
    expect(cards[2].querySelector('.vamis-list-select__image')?.classList.contains('vamis-list-select__image')).toBe(true)

    cards[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(formData(scoped, 'lsForm').item).toBe('b'))
    await flush()
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(1)
    expect(events.filter((e) => e.tag === 'click')).toHaveLength(1)
    expect(events.find((e) => e.tag === 'click')?.native).toBe(true)
    expect(events.some((e) => e.tag === 'focus')).toBe(false)

    const tplCards = host.querySelectorAll('.vamis-list-select')[1].querySelectorAll<HTMLElement>('.vamis-list-select__item')
    expect(tplCards[0].textContent).toBe('卡:甲')
    expect(tplCards[1].textContent).toBe('卡:乙')
    tplCards[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(formData(scoped, 'lsForm').tplItem).toBe('b'))
    await flush(4)
    expect(tplCards[1].textContent).toBe('活:乙')

    const btnCard = host.querySelectorAll('.vamis-list-select')[2].querySelector('.vamis-list-select__item') as HTMLElement
    const innerButton = btnCard.querySelector('button') as HTMLElement
    const changeBeforeInner = events.filter((e) => e.tag === 'change').length
    innerButton.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(changeBeforeInner)
    expect(formData(scoped, 'lsForm').btnItem).toBeUndefined()

    cards[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(events.some((e) => e.tag === 'formSubmit')).toBe(false))

    const { host: host2, scoped: scoped2 } = mount({
      type: 'form',
      name: 'lsForm2',
      actions: [],
      onEvent: { submit: { actions: [{ actionType: 'bOpt1LsInspect', tag: 'formSubmit2' }] } },
      body: { type: 'list-select', name: 'dbl', submitOnDBClick: true, options: [{ label: '双击项', value: 'd' }] },
    })
    await flush()
    const dblCard = host2.querySelector('.vamis-list-select__item') as HTMLElement
    dblCard.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(events.some((e) => e.tag === 'formSubmit2')).toBe(true))
    expect(formData(scoped2, 'lsForm2').dbl).toBe('d')
  })

  it('supports object-array multiple value and static selected cards with localized fallback labels', async () => {
    const { scoped } = mount({
      type: 'form',
      name: 'mf',
      actions: [],
      body: [
        {
          type: 'list-select',
          name: 'objs',
          multiple: true,
          joinValues: false,
          extractValue: false,
          options: [{ label: '甲', value: 'a', tag: 1 }, { label: '乙', value: 'b' }],
        },
      ],
    })
    await flush()
    // find this mounted host
    const hostEl = mounts[mounts.length - 1] ? document.querySelectorAll('.vamis-list-select')[0] as HTMLElement : null
    const cards = hostEl!.querySelectorAll<HTMLElement>('.vamis-list-select__item')
    cards[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    cards[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(formData(scoped, 'mf').objs).toEqual([{ label: '甲', value: 'a', tag: 1 }, { label: '乙', value: 'b' }]))

    const zh = mount({
      type: 'form',
      name: 'stZh',
      actions: [],
      body: [
        { type: 'list-select', name: 'st1', static: true, value: 'x', options: [{ label: '', value: 'x' }] },
        { type: 'list-select', name: 'st2', static: true, options: [{ label: '乙', value: 'y' }], staticPlaceholder: '业务空静态' },
      ],
    }, 'zh-CN')
    const en = mount({
      type: 'form',
      name: 'stEn',
      actions: [],
      body: [
        { type: 'list-select', name: 'st1', static: true, value: 'x', options: [{ label: '', value: 'x' }] },
        { type: 'list-select', name: 'st2', static: true, options: [{ label: '乙', value: 'y' }], staticPlaceholder: '业务空静态' },
      ],
    }, 'en-US')
    await flush()

    expect(zh.host.querySelector('.vamis-list-select__label')?.textContent).toBe('选项1')
    expect(en.host.querySelector('.vamis-list-select__label')?.textContent).toBe('Option 1')
    expect(en.host.querySelector('.vamis-list-select__placeholder')?.textContent).toBe('业务空静态')

    en.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(en.host.querySelector('.vamis-list-select__label')?.textContent).toBe('选项1')
  })
})
