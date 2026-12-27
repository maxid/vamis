// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const evs: Array<{ name: string; data: Record<string, unknown>; hasNative: boolean; storeVal: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt2ChainedSelectInspect', (action: unknown, ctx: unknown) => {
  const name = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  const data = { ...((ev?.data || {}) as Record<string, unknown>) }
  evs.push({
    name,
    data,
    hasNative: !!ev?.context?.nativeEvent,
    storeVal: c.form?.getData?.()?.csVal,
  })
  if (preventTags.has(name)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  evs.length = 0
  preventTags.clear()
  await nextTick()
  document.body.innerHTML = ''
})

function mount(body: unknown, envExtra: Record<string, unknown> = {}, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'form', name: 'csf', actions: [], body }, undefined, { locale, notify: () => {}, ...envExtra } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('csf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.csVal
}

function clickLevelTrigger(host: HTMLElement, level: number) {
  const triggers = host.querySelectorAll<HTMLElement>('.vamis-chained-select > .vamis-select > .vamis-select__input')
  expect(triggers[level], `trigger level ${level}`).toBeTruthy()
  triggers[level].click()
}

async function clickPopOption(label: string) {
  await vi.waitFor(() => {
    expect([...document.querySelectorAll('.vamis-select__popover .vamis-select__item')].some((el) => el.textContent?.trim() === label)).toBe(true)
  })
  const item = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')].find((el) => el.textContent?.trim() === label)!
  item.click()
  await flush(5)
}

const TREE_OPTS = [
  { label: '浙江', value: 'zj', children: [{ label: '杭州', value: 'hz' }, { label: '宁波', value: 'nb' }] },
  { label: '江苏', value: 'js', children: [{ label: '南京', value: 'nj' }] },
]

describe('B-Opt2 U6 chained-select contract runtime', () => {
  it('picks static levels with delimiter value, emits change without options/nativeEvent, honors prevented without closing menu', async () => {
    const { host, scoped } = mount({
      type: 'chained-select',
      id: 'csMain',
      name: 'csVal',
      mobileUI: false,
      delimiter: '|',
      options: TREE_OPTS,
      onEvent: {
        change: { actions: [{ actionType: 'bOpt2ChainedSelectInspect', tag: 'change' }] },
        click: { actions: [{ actionType: 'bOpt2ChainedSelectInspect', tag: 'hostClick' }] },
      },
    })
    await flush()

    clickLevelTrigger(host, 0)
    await flush(3)
    expect(evs.filter((e) => e.name === 'hostClick')).toHaveLength(1)
    await clickPopOption('浙江')
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(1)
    const ch0 = evs.find((e) => e.name === 'change')!
    expect(ch0.data.value).toBe('zj')
    expect('options' in ch0.data).toBe(false)
    expect('item' in ch0.data).toBe(false)
    expect(ch0.hasNative).toBe(false)
    expect(formVal(scoped)).toBe('zj')

    clickLevelTrigger(host, 1)
    await flush(2)
    await clickPopOption('杭州')
    expect(formVal(scoped)).toBe('zj|hz')
    expect([...host.querySelectorAll('.vamis-select__single')].map((el) => el.textContent?.trim())).toEqual(['浙江', '杭州'])

    preventTags.add('change')
    clickLevelTrigger(host, 1)
    await flush(2)
    await clickPopOption('宁波')
    expect(formVal(scoped)).toBe('zj|hz')
    expect(document.querySelectorAll('.vamis-select__popover').length).toBeGreaterThan(0)
    preventTags.clear()
    await clickPopOption('杭州')
    expect(formVal(scoped)).toBe('zj|hz')

    const beforeDo = evs.filter((e) => e.name === 'change').length
    const api = scoped.getComponentById('csMain') as { doAction: (a: unknown) => void }
    api.doAction({ actionType: 'clear' })
    await flush(4)
    expect(formVal(scoped)).toBe('')
    api.doAction({ actionType: 'setValue', args: { value: 'js|nj' } })
    await flush(4)
    expect(formVal(scoped)).toBe('js|nj')
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(beforeDo)
  })

  it('stores string array when joinValues false', async () => {
    const { host, scoped } = mount({
      type: 'chained-select',
      name: 'csVal',
      mobileUI: false,
      joinValues: false,
      options: TREE_OPTS,
      onEvent: { change: { actions: [{ actionType: 'bOpt2ChainedSelectInspect', tag: 'change' }] } },
    })
    await flush()
    clickLevelTrigger(host, 0)
    await flush(2)
    await clickPopOption('江苏')
    expect(formVal(scoped)).toEqual(['js'])
    clickLevelTrigger(host, 1)
    await flush(2)
    await clickPopOption('南京')
    expect(formVal(scoped)).toEqual(['js', 'nj'])
  })

  it('reloads remote source level 0 via doAction reload without emitting change', async () => {
    const fetcher = vi.fn(async (_api: unknown, ctx: { level?: number }) => ({
      status: 0,
      data: [{ label: `L${ctx?.level ?? 0}甲`, value: 'x' }],
    }))
    const { scoped } = mount({
      type: 'chained-select',
      id: 'csRemote',
      name: 'csVal',
      mobileUI: false,
      source: '/api/chain-options',
    }, { fetcher })
    await flush(10)
    const beforeReload = fetcher.mock.calls.length
    expect(beforeReload).toBeGreaterThan(0)
    const api = scoped.getComponentById('csRemote') as { doAction: (a: unknown) => Promise<void> }
    await api.doAction({ actionType: 'reload' })
    await flush(8)
    expect(fetcher.mock.calls.length).toBeGreaterThan(beforeReload)
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(0)
  })

  it('localizes trigger placeholder and search placeholder in en-US', async () => {
    const { host } = mount({
      type: 'chained-select',
      name: 'csVal',
      mobileUI: false,
      searchable: true,
      options: TREE_OPTS,
    }, {}, 'en-US')
    await flush()
    expect(host.querySelector('.vamis-select__placeholder')?.textContent).toBe('Select')
    clickLevelTrigger(host, 0)
    await flush(3)
    expect((document.querySelector('.vamis-select__search-input') as HTMLInputElement).getAttribute('placeholder')).toBe('Search')
  })
})
