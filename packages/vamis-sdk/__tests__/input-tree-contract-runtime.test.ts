// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Cap {
  tag: string
  data: Record<string, unknown>
  hasNative: boolean
  storeVal: unknown
}

const caps: Cap[] = []
const preventTags = new Set<string>()

registerAction('bOpt2InputTreeInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> }; scoped?: { registry?: Array<Record<string, any>> } }
  const ev = c.event
  const data = { ...((ev?.data || {}) as Record<string, unknown>) }
  caps.push({
    tag,
    data,
    hasNative: !!ev?.context?.nativeEvent,
    storeVal: c.form?.getData?.()?.itVal,
  })
  if (preventTags.has(tag)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  caps.length = 0
  preventTags.clear()
  await nextTick()
  document.body.innerHTML = ''
})

function mount(schema: unknown, envExtra: Record<string, unknown> = {}, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { locale, notify: () => {}, confirm: async () => true, ...envExtra } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function treeItem(host: HTMLElement, label: string): HTMLElement {
  const item = [...host.querySelectorAll<HTMLElement>('.vamis-tree__item')].find(
    (el) => (el.querySelector('.vamis-tree__text')?.textContent || '').trim() === label,
  )
  expect(item, `tree item ${label}`).toBeTruthy()
  return item!
}

function formData(scoped: ReturnType<typeof embed>, formName = 'itf') {
  return (scoped.getComponentByName(formName) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

const OPTS = [
  { label: '甲', value: 'a', children: [{ label: '甲一', value: 'a1' }] },
  { label: '乙', value: 'b' },
]

describe('B-Opt2 U3 input-tree contract runtime', () => {
  it('emits check change before write with selectedItems and item null; itemClick independent with host click bubbling', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'itf',
      actions: [],
      body: {
        type: 'input-tree',
        id: 'itMain',
        name: 'itVal',
        multiple: true,
        options: OPTS,
        onEvent: {
          change: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'change' }] },
          itemClick: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'itemClick' }] },
          click: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'hostClick' }] },
        },
      },
    })
    await flush()

    ;(treeItem(host, '甲').querySelector('.vamis-tree__check') as HTMLElement).click()
    await flush(4)
    const ch = caps.filter((c) => c.tag === 'change')
    expect(ch).toHaveLength(1)
    expect(ch[0].data.value).toBe('a')
    expect(ch[0].data.item).toBeNull()
    expect(ch[0].data.selectedItems).toHaveLength(1)
    expect(Array.isArray(ch[0].data.options)).toBe(true)
    expect(ch[0].hasNative).toBe(false)
    expect(formData(scoped).itVal).toBe('a')
    expect(caps.filter((c) => c.tag === 'itemClick')).toHaveLength(0)
    expect(caps.filter((c) => c.tag === 'hostClick')).toHaveLength(0)

    preventTags.add('change')
    ;(treeItem(host, '乙').querySelector('.vamis-tree__check') as HTMLElement).click()
    await flush(4)
    expect(formData(scoped).itVal).toBe('a')
    preventTags.clear()

    ;(treeItem(host, '乙').querySelector('.vamis-tree__content') as HTMLElement).click()
    await flush(4)
    const ic = caps.filter((c) => c.tag === 'itemClick')
    expect(ic).toHaveLength(1)
    expect((ic[0].data.item as { value: string }).value).toBe('b')
    expect(ic[0].hasNative).toBe(false)
    expect(caps.filter((c) => c.tag === 'change')).toHaveLength(3)
    expect(caps.filter((c) => c.tag === 'hostClick')).toHaveLength(1)
  })

  it('supports doAction add/edit/delete Confirm events with prevented blocking local CUD and setData via change', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'itf',
      actions: [],
      body: {
        type: 'input-tree',
        id: 'itCud',
        name: 'itVal',
        value: 'b',
        deleteConfirmText: false,
        options: OPTS,
        onEvent: {
          change: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'change' }] },
          addConfirm: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'addConfirm' }] },
          editConfirm: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'editConfirm' }] },
          deleteConfirm: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'deleteConfirm' }] },
        },
      },
    })
    await flush()
    const api = scoped.getComponentById('itCud') as { doAction: (a: unknown) => Promise<void>; setData: (v: unknown) => void }

    await api.doAction({ actionType: 'add', args: { item: { label: '新甲', value: 'newA' } } })
    await flush(4)
    const ac = caps.filter((c) => c.tag === 'addConfirm')
    expect(ac).toHaveLength(1)
    expect(ac[0].data.value).toBe('b')
    expect((ac[0].data.item as { value: string }).value).toBe('newA')
    expect('selectedItems' in ac[0].data).toBe(false)
    expect(host.textContent).toContain('新甲')

    preventTags.add('addConfirm')
    await api.doAction({ actionType: 'add', args: { item: { label: '阻止甲', value: 'blockA' } } })
    await flush(4)
    expect(caps.filter((c) => c.tag === 'addConfirm')).toHaveLength(2)
    expect(host.textContent).not.toContain('阻止甲')
    preventTags.clear()

    await api.doAction({ actionType: 'edit', args: { item: { label: '乙改名' }, originValue: 'b' } })
    await flush(4)
    expect(caps.filter((c) => c.tag === 'editConfirm')).toHaveLength(1)
    expect(host.textContent).toContain('乙改名')

    await api.doAction({ actionType: 'delete', args: { value: 'newA' } })
    await flush(4)
    expect(caps.filter((c) => c.tag === 'deleteConfirm')).toHaveLength(1)
    expect((caps.find((c) => c.tag === 'deleteConfirm')!.data.item as { value: string }).value).toBe('newA')
    expect(host.textContent).not.toContain('新甲')

    preventTags.add('deleteConfirm')
    await api.doAction({ actionType: 'delete', args: { value: 'a' } })
    await flush(4)
    expect(caps.filter((c) => c.tag === 'deleteConfirm')).toHaveLength(2)
    expect(treeItem(host, '甲').textContent).toContain('甲')
    preventTags.clear()

    const chBefore = caps.filter((c) => c.tag === 'change').length
    api.setData({ value: 'a' })
    await flush(3)
    expect(caps.filter((c) => c.tag === 'change').length).toBe(chBefore + 1)
    expect(formData(scoped).itVal).toBe('a')

    preventTags.add('change')
    await api.doAction({ actionType: 'clear' })
    await flush(3)
    expect(formData(scoped).itVal).toBe('a')
    preventTags.clear()
    await api.doAction({ actionType: 'clear' })
    await flush(3)
    expect(formData(scoped).itVal).toBe('')
  })

  it('emits deferLoadFinished with result and merged items where preventDefault does not roll back merged nodes', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { options: [{ label: '懒子节点', value: 'lc1' }] } }))
    const { host } = mount({
      type: 'input-tree',
      name: 'itVal',
      deferApi: '/api/lazy-kids',
      options: [{ label: '懒父', value: 'lazy1', defer: true, children: [] }],
      onEvent: {
        deferLoadFinished: { actions: [{ actionType: 'bOpt2InputTreeInspect', tag: 'defer' }, { actionType: 'preventDefault' }] },
      },
    }, { fetcher })
    await flush()
    const lazyRow = [...host.querySelectorAll<HTMLElement>('.vamis-tree__item')].find((el) => el.textContent?.includes('懒父'))!
    ;(lazyRow.querySelector('.vamis-tree__arrow') as HTMLElement).click()
    await vi.waitFor(() => expect(caps.filter((c) => c.tag === 'defer')).toHaveLength(1))
    await flush(4)
    const d = caps.find((c) => c.tag === 'defer')!
    expect(d.data.result).toBeTruthy()
    expect(Array.isArray(d.data.items)).toBe(true)
    expect(JSON.stringify(d.data.items)).toContain('lc1')
    expect(d.hasNative).toBe(false)
    expect(host.textContent).toContain('懒子节点')
  })

  it('localizes search placeholder and root label in en-US via TreeField runtime pack', async () => {
    const { host } = mount({
      type: 'input-tree',
      name: 'itVal',
      searchable: true,
      hideRoot: false,
      options: OPTS,
    }, {}, 'en-US')
    await flush()
    expect((host.querySelector('input.vamis-search-box__input') as HTMLInputElement).getAttribute('placeholder')).toBe('Search')
    expect(host.querySelector('.vamis-tree__text')?.textContent?.trim()).toBe('Root')
  })
})
