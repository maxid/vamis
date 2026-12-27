// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const evs: Array<{ name: string; data: Record<string, unknown>; hasNative: boolean; storeVal: unknown }> = []
const preventTags = new Set<string>()
let capturedRegistry: Array<Record<string, any>> = []

registerAction('bOpt2NestedSelectInspect', (action: unknown, ctx: unknown) => {
  const name = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> }; scoped?: { registry?: Array<Record<string, any>> } }
  const ev = c.event
  evs.push({
    name,
    data: { ...((ev?.data || {}) as Record<string, unknown>) },
    hasNative: !!ev?.context?.nativeEvent,
    storeVal: c.form?.getData?.()?.nsVal,
  })
  if (c.scoped?.registry) capturedRegistry = c.scoped.registry
  if (preventTags.has(name)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  evs.length = 0
  preventTags.clear()
  capturedRegistry = []
  await nextTick()
  document.body.innerHTML = ''
})

function mount(body: Record<string, unknown>, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'form', name: 'nsf', actions: [], body }, undefined, { locale, notify: () => {} } as never)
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
  return (scoped.getComponentByName('nsf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.nsVal
}

async function clickTrigger(host: HTMLElement) {
  ;(host.querySelector('.vamis-nested-select') as HTMLElement).click()
  await flush(5)
}

async function clickColOption(text: string) {
  const dd = [...document.querySelectorAll<HTMLElement>('.vamis-nested-select__dropdown')].filter((el) => el.offsetParent !== null || el.isConnected).pop()!
  const opt = [...dd.querySelectorAll<HTMLElement>('.vamis-nested-select__option')].find((el) => (el.textContent || '').trim() === text)
  expect(opt, `option ${text}`).toBeTruthy()
  opt!.click()
  await flush(5)
}

describe('B-Opt2 U5 nested-select contract runtime', () => {
  it('emits focus -> change -> blur on single pick and honors prevented with menu close; onlyLeaf blocks parent commit', async () => {
    const { host, scoped } = mount({
      type: 'nested-select',
      id: 'nsMain',
      name: 'nsVal',
      clearable: true,
      menuClassName: 'biz-menu-a',
      options: [
        { label: '华东', value: 'hd', children: [{ label: '上海', value: 'sh' }, { label: '杭州', value: 'hz' }] },
      ],
      onEvent: {
        change: { actions: [{ actionType: 'bOpt2NestedSelectInspect', tag: 'change' }] },
        focus: { actions: [{ actionType: 'bOpt2NestedSelectInspect', tag: 'focus' }] },
        blur: { actions: [{ actionType: 'bOpt2NestedSelectInspect', tag: 'blur' }] },
      },
    })
    await flush()
    await clickTrigger(host)
    expect(evs.map((e) => e.name)).toEqual(['focus'])
    expect(document.querySelector('.vamis-nested-select__menu')?.classList.contains('biz-menu-a')).toBe(true)

    await clickColOption('华东')
    // non-cascade default single picks parent directly and closes
    expect(evs.map((e) => e.name)).toEqual(['focus', 'change', 'blur'])
    expect(evs.find((e) => e.name === 'change')!.data.value).toBe('hd')
    expect(formVal(scoped)).toBe('hd')
    expect(evs.every((e) => !e.hasNative)).toBe(true)

    // prevented change on clear still emits change but keeps store value
    preventTags.add('change')
    ;(host.querySelector('.vamis-nested-select__clear') as HTMLElement).click()
    await flush(4)
    expect(formVal(scoped)).toBe('hd')
    preventTags.clear()

    // onlyLeaf single
    const second = mount({
      type: 'nested-select',
      name: 'nsVal',
      onlyLeaf: true,
      options: [{ label: '华东', value: 'hd', children: [{ label: '上海', value: 'sh' }] }],
      onEvent: { change: { actions: [{ actionType: 'bOpt2NestedSelectInspect', tag: 'leafChange' }] } },
    })
    void second
    evs.length = 0
    const host2 = mounts[mounts.length - 1]
    await clickTrigger(second.host)
    await clickColOption('华东')
    expect(evs.filter((e) => e.name === 'leafChange')).toHaveLength(0)
    expect(document.querySelectorAll('.vamis-nested-select__dropdown').length).toBeGreaterThan(0)
    await clickColOption('上海')
    expect(evs.filter((e) => e.name === 'leafChange')).toHaveLength(1)
    expect(evs.find((e) => e.name === 'leafChange')!.data.value).toBe('sh')
    void host2
  })

  it('serializes multiple joinValues/extractValue combinations and reports exact dual scoped api behavior', async () => {
    const { host, scoped } = mount({
      type: 'nested-select',
      id: 'nsMulti',
      name: 'nsVal',
      multiple: true,
      joinValues: false,
      extractValue: true,
      clearable: true,
      options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }],
      onEvent: { change: { actions: [{ actionType: 'bOpt2NestedSelectInspect', tag: 'mChange' }] } },
    })
    await flush()
    await clickTrigger(host)
    await clickColOption('甲')
    await clickColOption('乙')
    expect(formVal(scoped)).toEqual(['a', 'b'])

    const matches = capturedRegistry.filter((item) => item.name === 'nsMulti')
    expect(matches.length).toBeGreaterThanOrEqual(2)
    const ctlApi = matches.find((i) => typeof i.setData === 'function')!
    const ownApi = matches.find((i) => typeof i.getValue === 'function')!
    expect(ctlApi).toBeTruthy()
    expect(ownApi).toBeTruthy()
    expect(scoped.getComponentById('nsMulti')).toBe(ctlApi)

    const chBefore = evs.filter((e) => e.name === 'mChange').length
    // NestedSelect own reset/setValue direct write without change; optionsControl reset/setValue differ
    ownApi.doAction({ actionType: 'reset' })
    await flush(3)
    expect(evs.filter((e) => e.name === 'mChange')).toHaveLength(chBefore)

    // optionsControl doAction setValue writes directly without change
    ctlApi.doAction({ actionType: 'setValue', args: { value: ['b'] } })
    await flush(3)
    expect(formVal(scoped)).toEqual(['b'])
    expect(evs.filter((e) => e.name === 'mChange')).toHaveLength(chBefore)

    // own clear commits via ctl.commit and emits change with resetValue fallback
    await ownApi.doAction({ actionType: 'clear' })
    await flush(4)
    expect(evs.filter((e) => e.name === 'mChange').length).toBe(chBefore + 1)
  })

  it('shows localized default noResultsText in zh-CN and en-US (regression: missing noResult key)', async () => {
    for (const [locale, expected] of [['zh-CN', '未找到任何结果'], ['en-US', 'No results found']] as const) {
      const { host } = mount({
        type: 'nested-select',
        name: 'nsVal',
        searchable: true,
        options: [{ label: '甲', value: 'a' }],
      }, locale)
      await flush()
      await clickTrigger(host)
      const input = host.querySelector('.vamis-nested-select__search-input') as HTMLInputElement
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'zzz-none')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await flush(4)
      const noRes = document.querySelector('.vamis-nested-select__option.is-no-result')
      expect(noRes?.textContent?.trim(), locale).toBe(expected)
      mounts.pop()?.unmount()
    }
  })
})

describe('cascader-select shared SFC runtime vs editor contract boundary', () => {
  it('cascader-select still renders NestedSelect and dispatches runtime change while staying absent in contract lookup', async () => {
    expect(getComponentContract('cascader-select').status).toBe('absent')
    const { host, scoped } = mount({
      type: 'cascader-select',
      name: 'nsVal',
      options: [{ label: '甲', value: 'a' }],
      onEvent: { change: { actions: [{ actionType: 'bOpt2NestedSelectInspect', tag: 'cascaderChange' }] } },
    })
    await flush()
    await clickTrigger(host)
    await clickColOption('甲')
    expect(formVal(scoped)).toBe('a')
    expect(evs.filter((e) => e.name === 'cascaderChange')).toHaveLength(1)
  })
})
