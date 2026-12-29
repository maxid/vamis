// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import { createProtocolFetcher } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import { embed, type VamisScoped } from '../src/embed'

const cleanups: Array<() => void> = []

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
  localStorage.clear()
  vi.restoreAllMocks()
})

async function settle(rounds = 6) {
  for (let i = 0; i < rounds; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
  }
}

const columns = [
  { name: 'code', label: '编码' },
  { name: 'status', label: '状态' },
  { name: 'amount', label: '金额' },
]
const items = [{ id: 1, code: 'A-1', status: '启用', amount: 100 }]

function headLabels(host: HTMLElement): string[] {
  return [...host.querySelectorAll('thead th')].map((th) => th.textContent?.trim() || '')
}

async function toggleColumn(host: HTMLElement, label: string) {
  const btn = host.querySelector<HTMLElement>('.vamis-column-toggler__btn')
  expect(btn, 'columns toggler button').toBeTruthy()
  btn!.click()
  await settle(2)
  const menu = document.querySelector<HTMLElement>('.vamis-column-toggler__menu')
  expect(menu).toBeTruthy()
  const targetLabel = [...menu!.querySelectorAll<HTMLElement>('.vamis-column-toggler__item label')]
    .find((el) => el.textContent?.trim() === label)
  expect(targetLabel, `menu label ${label}`).toBeTruthy()
  targetLabel!.click()
  await settle(3)
  // 关闭浮层避免 next 断言读到旧菜单
  document.body.click()
  await settle(2)
}

function mountVue(schema: Record<string, unknown>, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp({
    setup() {
      return () => h(VamisRoot, { schema, data, env })
    },
  })
  app.use(createPinia())
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

function mountEmbed(schema: Record<string, unknown>, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped: VamisScoped = embed(host, schema as never, data ? { data } : undefined, env as never)
  cleanups.push(() => {
    scoped.unmount()
    host.remove()
  })
  return host
}

describe('CRUD 原生 persistKey 列显隐持久化', () => {
  it('列显隐写入 localStorage 与 Table 同格式 key，重挂载后恢复；Vue VamisRoot 与 vamis.embed 一致', async () => {
    const schema = { type: 'crud', columnsTogglable: true, persistKey: 'test-cols', columns, source: '${items}' }
    const host1 = mountVue(schema, { items })
    await settle()
    expect(headLabels(host1).some((t) => t.includes('状态'))).toBe(true)

    await toggleColumn(host1, '状态')
    expect(headLabels(host1).some((t) => t.includes('状态'))).toBe(false)
    const raw = localStorage.getItem('test-cols')
    expect(raw).toBeTruthy()
    expect(JSON.parse(raw!).unToggledColumns).toEqual(['status'])

    cleanups.pop()?.()
    const host2 = mountEmbed(schema, { items })
    await settle()
    expect(headLabels(host2).some((t) => t.includes('状态'))).toBe(false)
    expect(headLabels(host2).some((t) => t.includes('编码'))).toBe(true)
    expect(headLabels(host2).some((t) => t.includes('金额'))).toBe(true)

    // 再次显示回来
    await toggleColumn(host2, '状态')
    expect(headLabels(host2).some((t) => t.includes('状态'))).toBe(true)
    expect(JSON.parse(localStorage.getItem('test-cols')!).unToggledColumns).toEqual([])
  })

  it('损坏 JSON 回退全部默认可见；localStorage 抛错时安全忽略', async () => {
    localStorage.setItem('test-cols', '{broken json')
    const schema = { type: 'crud', columnsTogglable: true, persistKey: 'test-cols', columns, source: '${items}' }
    const host = mountVue(schema, { items })
    await settle()
    expect(headLabels(host).some((t) => t.includes('状态'))).toBe(true)

    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceeded', 'QuotaExceededError')
    })
    await expect(toggleColumn(host, '状态')).resolves.toBeUndefined()
    expect(spy).toHaveBeenCalled()
    expect(headLabels(host).some((t) => t.includes('状态'))).toBe(false)
  })

  it('未传 persistKey 的对照 CRUD 切换列显隐时 0 列持久化 localStorage 读写', async () => {
    const setSpy = vi.spyOn(localStorage, 'setItem')
    const getSpy = vi.spyOn(localStorage, 'getItem')
    const schema = { type: 'crud', columnsTogglable: true, columns, source: '${items}' }
    const host = mountVue(schema, { items })
    await settle()
    setSpy.mockClear()
    getSpy.mockClear()

    await toggleColumn(host, '状态')
    expect(headLabels(host).some((t) => t.includes('状态'))).toBe(false)
    expect(setSpy).not.toHaveBeenCalled()
    expect(getSpy).not.toHaveBeenCalled()
  })

  it('pro-resource crudSpec.persistColumnsKey 编译透传 persistKey 并生效', async () => {
    registerProRenderers()
    const schema = {
      type: 'pro-resource',
      crudSpec: {
        resource: 'PersistItem',
        columnsTogglable: true,
        persistColumnsKey: 'pro-spec-cols',
        fields: [
          { name: 'code', label: '编码' },
          { name: 'status', label: '状态' },
          { name: 'amount', label: '金额' },
        ],
        actions: { list: { url: '/api/gb-persist-items' } },
      },
    }
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis', isList: () => true },
      transport: async () => new Response(JSON.stringify({ status: 0, msg: '', data: { items, total: items.length } }), { status: 200, headers: { 'content-type': 'application/json' } }),
    })
    const env = { fetcher }
    const host1 = mountVue(schema, undefined, env)
    await settle()
    expect(host1.querySelector('.vamis-crud')).toBeTruthy()
    expect(host1.querySelector('.vamis-column-toggler__btn')).toBeTruthy()
    await toggleColumn(host1, '金额')
    expect(JSON.parse(localStorage.getItem('pro-spec-cols')!).unToggledColumns).toEqual(['amount'])

    cleanups.pop()?.()
    const host2 = mountEmbed(schema, undefined, env)
    await settle()
    expect(headLabels(host2).some((t) => t.includes('金额'))).toBe(false)
  })
})
