// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const tags: string[] = []
const evs: Array<{ name: string; data: Record<string, unknown>; hasNative: boolean; storeVal: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt2TreeSelectInspect', (action: unknown, ctx: unknown) => {
  const name = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  tags.push(name)
  evs.push({
    name,
    data: { ...((ev?.data || {}) as Record<string, unknown>) },
    hasNative: !!ev?.context?.nativeEvent,
    storeVal: c.form?.getData?.()?.tsVal,
  })
  if (preventTags.has(name)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  tags.length = 0
  evs.length = 0
  preventTags.clear()
  await nextTick()
  document.body.innerHTML = ''
})

function mount(schema: unknown, envExtra: Record<string, unknown> = {}, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { locale, notify: () => {}, ...envExtra } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function popItem(label: string): HTMLElement {
  const item = [...document.querySelectorAll<HTMLElement>('.vamis-tree-select__popover .vamis-tree__item')].find(
    (el) => (el.querySelector('.vamis-tree__text')?.textContent || '').trim() === label,
  )
  expect(item, `popover item ${label}`).toBeTruthy()
  return item!
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('tsf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.tsVal
}

const OPTS = [
  { label: '甲', value: 'a' },
  { label: '乙', value: 'b' },
  { label: '丙', value: 'c' },
]

describe('B-Opt2 U4 tree-select contract runtime', () => {
  it('emits focus on open, itemClick before change then blur on single pick with prevented semantics', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tsf',
      actions: [],
      body: {
        type: 'tree-select',
        name: 'tsVal',
        value: 'b',
        options: OPTS,
        onEvent: {
          change: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'change' }] },
          focus: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'focus' }] },
          blur: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'blur' }] },
          itemClick: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'itemClick' }] },
          click: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'hostClick' }] },
        },
      },
    })
    await flush()
    preventTags.add('focus')
    ;(host.querySelector('.vamis-tree-select .vamis-select__input') as HTMLElement).click()
    await flush(4)
    expect(document.querySelector('.vamis-tree-select__popover')).toBeTruthy()
    expect(tags).toEqual(['hostClick', 'focus'])
    expect(evs.find((e) => e.name === 'focus')!.data.value).toBe('b')
    preventTags.clear()

    ;(popItem('乙').querySelector('.vamis-tree__content') as HTMLElement).click()
    await flush(5)
    expect(tags).toEqual(['hostClick', 'focus', 'itemClick', 'change', 'blur'])
    const change = evs.find((e) => e.name === 'change')!
    expect(change.data.value).toBe('b')
    expect(change.storeVal).toBe('b')
    expect(change.hasNative).toBe(false)
    const ic = evs.find((e) => e.name === 'itemClick')!
    expect('selectedItems' in ic.data).toBe(false)
    expect((ic.data.item as { value: string }).value).toBe('b')
    expect(formVal(scoped)).toBe('b')
    expect(evs.find((e) => e.name === 'blur')!.data.value).toBe('b')

    // prevented change keeps dropdown open and store unchanged
    preventTags.add('change')
    ;(host.querySelector('.vamis-tree-select .vamis-select__input') as HTMLElement).click()
    await flush(4)
    ;(popItem('丙').querySelector('.vamis-tree__content') as HTMLElement).click()
    await flush(5)
    expect(formVal(scoped)).toBe('b')
    expect(document.querySelector('.vamis-tree-select__popover')).toBeTruthy()
  })

  it('distinguishes setData direct write from doAction clear/setValue change and fires CUD confirm events', async () => {
    const { scoped } = mount({
      type: 'form',
      name: 'tsf',
      actions: [],
      body: {
        type: 'tree-select',
        id: 'tsMain',
        name: 'tsVal',
        value: 'a',
        deleteConfirmText: false,
        options: OPTS,
        onEvent: {
          change: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'change' }] },
          addConfirm: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'addConfirm' }] },
          editConfirm: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'editConfirm' }] },
          deleteConfirm: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'deleteConfirm' }] },
        },
      },
    })
    await flush()
    const api = scoped.getComponentById('tsMain') as {
      setData: (v: unknown) => void
      doAction: (a: unknown) => Promise<void>
    }
    api.setData({ value: 'c' })
    await flush(4)
    expect(formVal(scoped)).toBe('c')
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(0)

    preventTags.add('change')
    await api.doAction({ actionType: 'setValue', args: { value: 'a' } })
    await flush(4)
    expect(formVal(scoped)).toBe('c')
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(1)
    preventTags.clear()

    await api.doAction({ actionType: 'clear' })
    await flush(4)
    expect(formVal(scoped)).toBe('')

    await api.doAction({ actionType: 'add', args: { item: { label: '丁', value: 'd' } } })
    await flush(4)
    expect(evs.filter((e) => e.name === 'addConfirm')).toHaveLength(1)

    await api.doAction({ actionType: 'edit', args: { item: { label: '丁改' }, originValue: 'd' } })
    await flush(4)
    expect(evs.filter((e) => e.name === 'editConfirm')).toHaveLength(1)

    await api.doAction({ actionType: 'delete', args: { value: 'd' } })
    await flush(4)
    expect(evs.filter((e) => e.name === 'deleteConfirm')).toHaveLength(1)
  })

  it('emits deferLoadFinished and localizes en-US trigger placeholder and clear/remove aria labels', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { options: [{ label: 'Lazy Kid', value: 'lk' }] } }))
    const { host } = mount({
      type: 'form',
      name: 'tsf',
      actions: [],
      body: [
        {
          type: 'tree-select',
          name: 'tsVal',
          deferApi: '/api/ts-lazy',
          clearable: true,
          options: [{ label: 'Lazy Root', value: 'lr', defer: true, children: [] }],
          onEvent: { deferLoadFinished: { actions: [{ actionType: 'bOpt2TreeSelectInspect', tag: 'defer' }] } },
        },
        { type: 'tree-select', name: 'enPlaceholderOnly', options: OPTS },
      ],
    }, { fetcher }, 'en-US')
    await flush()

    ;(host.querySelector('.vamis-tree-select .vamis-select__input') as HTMLElement).click()
    await flush(3)
    const lazyRow = [...document.querySelectorAll<HTMLElement>('.vamis-tree-select__popover .vamis-tree__item')].find((el) => el.textContent?.includes('Lazy Root'))!
    ;(lazyRow.querySelector('.vamis-tree__arrow') as HTMLElement).click()
    await vi.waitFor(() => expect(evs.filter((e) => e.name === 'defer')).toHaveLength(1))
    expect(evs.find((e) => e.name === 'defer')!.data.result).toBeTruthy()
    expect(evs.find((e) => e.name === 'defer')!.hasNative).toBe(false)

    // Close first dropdown by clicking outside
    document.body.click()
    await flush(3)

    const enHost = host
    const placeholders = [...enHost.querySelectorAll('.vamis-tree-select .vamis-select__placeholder')].map((el) => el.textContent)
    expect(placeholders).toContain('Select')

    const { host: chipHost } = mount({ type: 'form', name: 'cf2', actions: [], body: { type: 'tree-select', name: 'chips', multiple: true, clearable: true, value: 'a,b', options: OPTS } }, {}, 'en-US')
    await flush()
    expect(chipHost.querySelector('.vamis-select__clear')?.getAttribute('aria-label')).toBe('Clear')
    expect(chipHost.querySelector('.vamis-select__chip-close')?.getAttribute('aria-label')).toBe('Remove')
  })
})
