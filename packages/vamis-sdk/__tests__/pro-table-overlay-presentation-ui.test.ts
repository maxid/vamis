// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  createProtocolFetcher,
  registerLocalePack,
  resolveRenderer,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { compileResourceCrud, proLocalePack, type ProCrudSpec } from '@maxid-open/vamis-pro'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import { embed } from '../src/embed'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import { proDemoLocaleEnUS } from '../../../playground/src/pro/locales/en-US'
import { proDemoLocaleZhCN } from '../../../playground/src/pro/locales/zh-CN'
import { orderLocalePack } from '../../../playground/src/examples/pro/locales'
import { buildCrudGeneralPage, buildListAdvancedPage, buildTreeMasterPage } from '../../../playground/src/examples/pro/benchmark-list-pages'
import { buildSystemDictPage } from '../../../playground/src/examples/pro/benchmark-system-pages'
import {
  buildCrudDeclarativePage,
  buildCrudSpecDeclarativeConfig,
  buildTreeTableDeclarativePage,
} from '../../../playground/src/examples/pro/benchmark-declarative-pages'
import { buildOrderCenterPages } from '../../../playground/src/examples/pro/order-center'

registerLocalePack(proLocalePack)
registerLocalePack(orderLocalePack)
registerLocalePack({ 'zh-CN': proDemoLocaleZhCN, 'en-US': proDemoLocaleEnUS })

type Rec = Record<string, unknown>
type Entry = 'sdk' | 'vue'

const ITEMS_URL = '/api/pro-mock/benchmark/items'
const cleanups: Array<() => void> = []
const origFetch = window.fetch
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function mountDual(entry: Entry, schema: unknown, opts: { data?: Rec; locale?: string } = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const notify = vi.fn()
  const locale = opts.locale || 'zh-CN'
  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'vamis',
      isList: (api) => {
        const path = String(api.url || '').split('?')[0]
        return [ITEMS_URL, '/api/pro-mock/orders', '/api/pro-mock/benchmark/dict-items'].includes(path)
      },
    },
    timeoutMs: 5000,
    transport: ((url: string, init?: RequestInit) => window.fetch(url, init)) as never,
  })
  const env: Rec = { fetcher, notify, locale, parseLocation: false }
  let setLocale: (next: string) => void
  let unmountFn: () => void

  if (entry === 'vue') {
    const state = reactive({ locale, data: { ...(opts.data || {}) } })
    const app: App = createApp(defineComponent({
      setup() {
        return () => h(VamisRoot, {
          schema: schema as never,
          data: state.data,
          locale: state.locale,
          env: { ...env, locale: state.locale },
        })
      },
    }))
    app.use(createPinia())
    app.mount(host)
    let done = false
    unmountFn = () => { if (done) return; done = true; app.unmount(); host.remove() }
    setLocale = (next) => { state.locale = next }
  } else {
    const instance = embed(
      host,
      schema as never,
      { data: { ...(opts.data || {}) }, locale },
      { ...env, locale } as never,
    )
    let done = false
    unmountFn = () => { if (done) return; done = true; instance.unmount(); host.remove() }
    setLocale = (next) => instance.updateProps({ locale: next })
  }
  cleanups.push(unmountFn)
  return { host, notify, unmount: unmountFn, setLocale }
}

function overlays(kind?: 'dialog' | 'drawer'): HTMLElement[] {
  const sel = kind ? `[data-vamis-overlay="${kind}"]` : '[data-vamis-overlay="dialog"], [data-vamis-overlay="drawer"]'
  return [...document.querySelectorAll<HTMLElement>(sel)]
}

function topOverlay(kind?: 'dialog' | 'drawer'): HTMLElement | undefined {
  const list = overlays(kind)
  return list.length ? list[list.length - 1] : undefined
}

function overlayBtn(label: string, kind?: 'dialog' | 'drawer'): HTMLButtonElement | undefined {
  const root = topOverlay(kind)
  if (!root) return undefined
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function hostBtn(host: ParentNode, label: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function rowEl(host: ParentNode, text: string, rootSel?: string): HTMLElement | undefined {
  const root = rootSel ? host.querySelector(rootSel) || host : host
  return [...root.querySelectorAll<HTMLElement>('tbody tr')].find((tr) => tr.textContent?.includes(text))
}

function rowBtn(host: ParentNode, rowText: string, label: string, rootSel?: string): HTMLButtonElement | undefined {
  const tr = rowEl(host, rowText, rootSel)
  return tr ? [...tr.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label) : undefined
}

function overlayInput(name: string, kind?: 'dialog' | 'drawer'): HTMLInputElement | undefined {
  return topOverlay(kind)?.querySelector<HTMLInputElement>(`input[name="${name}"]`) ?? undefined
}

async function typeInto(input: HTMLInputElement, value: string) {
  const proto = Object.getPrototypeOf(input) as { value: unknown }
  const desc = Object.getOwnPropertyDescriptor(proto, 'value')
  if (desc?.set) desc.set.call(input, value)
  else input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

async function settle(ms = 40) {
  for (let i = 0; i < 3; i++) await nextTick()
  await sleep(ms)
  await nextTick()
}

async function clickSwitch(host: ParentNode, label: string) {
  const map: Record<string, [string, 'dialog' | 'drawer']> = {
    '详情：弹框': ['.detail-overlay-radios', 'dialog'],
    '详情：抽屉': ['.detail-overlay-radios', 'drawer'],
    '编辑：弹框': ['.edit-overlay-radios', 'dialog'],
    '编辑：抽屉': ['.edit-overlay-radios', 'drawer'],
    '详情/编辑：弹框': ['.combined-overlay-radios', 'dialog'],
    '详情/编辑：抽屉': ['.combined-overlay-radios', 'drawer'],
  }
  const [sel, val] = map[label] || []
  const group = sel ? host.querySelector(sel) : null
  expect(group, `radio group for "${label}"`).toBeTruthy()
  const input = group!.querySelector<HTMLInputElement>(`input[type="radio"][value="${val}"]`)
  expect(input, `radio input "${val}"`).toBeTruthy()
  input!.closest('label')!.click()
  await settle(60)
}

async function clickOverlayBtn(label: string, kind?: 'dialog' | 'drawer') {
  const btn = overlayBtn(label, kind)
  expect(btn, `overlay button "${label}" in ${kind || 'overlay'}`).toBeTruthy()
  btn!.click()
  await settle(50)
}

beforeEach(() => {
  window.fetch = origFetch
  resetProMock()
  sessionStorage.clear()
  localStorage.clear()
  window.history.replaceState({}, '', '/index.html')
  installMockFetch()
})

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.querySelectorAll('[data-vamis-overlay], [data-vamis-toast="host"]').forEach((el) => el.remove())
  document.body.innerHTML = ''
  window.fetch = origFetch
  resetProMock()
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
})

/* ================================================================== */
/* 纯编译 Schema 脱离 Pro 渲染器独立运行（必须先于任何 registerProRenderers 执行） */
/* ================================================================== */

describe('compileResourceCrud 详情/编辑弹框与抽屉纯编译产物独立运行', () => {
  function specWith(overrides: Rec = {}): ProCrudSpec {
    return {
      resource: 'Item',
      name: 'PureOverlayCrud',
      syncLocation: false,
      view: { pageSize: 5, syncLocation: false },
      fields: [
        { name: 'code', label: '编码', type: 'input-text', filterable: false },
        { name: 'title', label: '名称', type: 'input-text', required: true, filterable: false },
        { name: 'status', label: '状态', type: 'input-text', filterable: false },
      ],
      versionField: 'version',
      detail: true,
      actions: {
        list: { url: ITEMS_URL, method: 'get' },
        update: { url: `${ITEMS_URL}/\${id}`, method: 'post' },
      },
      ...overrides,
    } as ProCrudSpec
  }

  it.each(['vue', 'sdk'] as const)('%s：presentation=drawer 时详情与编辑均开抽屉，编辑回填/保存/关闭/刷新闭环', async (entry) => {
    expect(resolveRenderer('pro-resource')).toBeNull()
    const compiled = JSON.parse(JSON.stringify(compileResourceCrud(specWith({ presentation: 'drawer' })))) as SchemaObject
    expect(JSON.stringify(compiled)).not.toContain('"pro-')
    const m = mountDual(entry, compiled)
    await vi.waitFor(() => expect(rowEl(m.host, 'AST-1001')).toBeTruthy(), { timeout: 8000 })

    // 详情抽屉
    rowBtn(m.host, 'AST-1001', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    expect(topOverlay('dialog')).toBeUndefined()
    expect(topOverlay('drawer')!.textContent).toContain('边缘计算节点-01')
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 8000 })

    // 编辑抽屉：回填 + 提交 + 自动关抽屉 + 列表刷新
    rowBtn(m.host, 'AST-1001', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'drawer')?.value).toBe('边缘计算节点-01'), { timeout: 8000 })
    await typeInto(overlayInput('title', 'drawer')!, '纯编译抽屉改名结果')
    const getsBefore = handleProMock({ method: 'GET', pathname: `${ITEMS_URL}/item-1`, query: {}, body: {} })
    expect(getsBefore).toBeTruthy()
    await clickOverlayBtn('确认', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(m.host, '纯编译抽屉改名结果')).toBeTruthy(), { timeout: 10000 })
    m.unmount()
  }, 30000)

  it.each(['vue', 'sdk'] as const)('%s：detail.presentation 与 update.presentation 分别覆盖顶层 drawer/dialog', async (entry) => {
    const compiled = compileResourceCrud(specWith({
      presentation: 'drawer',
      detail: { presentation: 'dialog' },
      actions: { list: { url: ITEMS_URL, method: 'get' }, update: { url: `${ITEMS_URL}/\${id}`, method: 'post', presentation: 'dialog' } },
    })) as SchemaObject
    const m = mountDual(entry, compiled)
    await vi.waitFor(() => expect(rowEl(m.host, 'AST-1001')).toBeTruthy(), { timeout: 8000 })

    rowBtn(m.host, 'AST-1001', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay('dialog')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 8000 })

    rowBtn(m.host, 'AST-1001', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'dialog')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('取消', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 8000 })
    m.unmount()
  }, 30000)
})

/* ================================================================== */
/* 注册 Pro 渲染器后的 pro-resource / pro-page 与演示示例页面交互矩阵 */
/* ================================================================== */

describe('vamis-pro 表格示例详情/编辑弹框或抽屉交互', () => {
  beforeEach(() => {
    registerProRenderers()
    registerLocalePack(proLocalePack)
  })

  it.each(['vue', 'sdk'] as const)('mode:resource 详情分别用 dialog 与 drawer 配置并真实开对应浮层 (%s)', async (_entry) => {
    for (const [entry, pres] of [[_entry, 'dialog'], [_entry, 'drawer']] as const) {
      const pages = buildOrderCenterPages('zh-CN', 'viewer', '/api/pro-mock/orders', 2, { detailPresentation: pres })
      const pageSchema = pages.find((p) => p.url === '/orders')!.schema as SchemaObject
      const m = mountDual(entry, pageSchema, { data: { canApproveOrder: false } })
      await vi.waitFor(() => expect(m.host.textContent).toContain('V-001'), { timeout: 8000 })
      rowBtn(m.host, 'V-001', '详情')!.click()
      await vi.waitFor(() => expect(topOverlay(pres)?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
      expect(topOverlay(pres === 'dialog' ? 'drawer' : 'dialog')).toBeUndefined()
      await clickOverlayBtn('关闭', pres)
      await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 8000 })
      m.unmount()
    }
  }, 30000)

  it.each(['vue', 'sdk'] as const)('/crud-general 原生示例：详情与编辑各自独立切换弹框/抽屉，抽屉提交真实落库并刷新 (%s)', async (entry) => {
    const m = mountDual(entry, buildCrudGeneralPage())
    await vi.waitFor(() => expect(rowEl(m.host, 'AST-1001', '.benchmark-general-crud')).toBeTruthy(), { timeout: 8000 })

    // 默认均为弹框
    rowBtn(m.host, 'AST-1001', '详情', '.benchmark-general-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('dialog')?.querySelector('.vamis-property')?.textContent).toContain('边缘计算节点-01'), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    rowBtn(m.host, 'AST-1001', '编辑', '.benchmark-general-crud')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'dialog')?.value).toBe('边缘计算节点-01'), { timeout: 8000 })
    await clickOverlayBtn('取消', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    // 只把详情切成抽屉：编辑仍是弹框
    await clickSwitch(m.host, '详情：抽屉')
    expect(m.host.querySelector<HTMLInputElement>('.detail-overlay-radios input[type="radio"][value="drawer"]')?.checked).toBe(true)
    rowBtn(m.host, 'AST-1001', '详情', '.benchmark-general-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    expect(topOverlay('dialog')).toBeUndefined()
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    // 再把编辑也切成抽屉：真实修改并保存
    await clickSwitch(m.host, '编辑：抽屉')
    rowBtn(m.host, 'AST-1001', '编辑', '.benchmark-general-crud')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'drawer')?.value).toBe('边缘计算节点-01'), { timeout: 8000 })
    expect(topOverlay('dialog')).toBeUndefined()
    await typeInto(overlayInput('title', 'drawer')!, '原生示例抽屉改名成功')
    await clickOverlayBtn('保存修改', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(m.host, '原生示例抽屉改名成功', '.benchmark-general-crud')).toBeTruthy(), { timeout: 10000 })

    // 非 id 主键区按 code 改名也随编辑开关进入抽屉
    rowBtn(m.host, 'AST-1002', '按code改名', '.benchmark-code-crud')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'drawer')).toBeTruthy(), { timeout: 8000 })
    await typeInto(overlayInput('title', 'drawer')!, '按编码抽屉改名')
    await clickOverlayBtn('按编码保存', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 10000 })

    // 切回弹框验证可逆
    await clickSwitch(m.host, '详情：弹框')
    await clickSwitch(m.host, '编辑：弹框')
    rowBtn(m.host, 'AST-1002', '详情', '.benchmark-general-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('dialog')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    m.unmount()
  }, 45000)

  it.each(['vue', 'sdk'] as const)('/list-advanced 与 /tree-master 行详情/编辑同样支持弹框/抽屉配置与切换 (%s)', async (entry) => {
    const m = mountDual(entry, buildListAdvancedPage({ detailPresentation: 'drawer', editPresentation: 'dialog' }))
    await vi.waitFor(() => expect(rowEl(m.host, 'AST-1001', '.benchmark-advanced-crud')).toBeTruthy(), { timeout: 8000 })
    rowBtn(m.host, 'AST-1001', '详情', '.benchmark-advanced-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    rowBtn(m.host, 'AST-1001', '编辑', '.benchmark-advanced-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('dialog')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('取消', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    m.unmount()

    const tree = mountDual(entry, buildTreeMasterPage({ detailPresentation: 'dialog', editPresentation: 'drawer' }))
    await vi.waitFor(() => expect(rowEl(tree.host, 'AST-1001', '.benchmark-tree-master-crud')).toBeTruthy(), { timeout: 8000 })
    rowBtn(tree.host, 'AST-1001', '编辑', '.benchmark-tree-master-crud')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'drawer')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('取消', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    await clickSwitch(tree.host, '详情：抽屉')
    rowBtn(tree.host, 'AST-1001', '详情', '.benchmark-tree-master-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    tree.unmount()
  }, 45000)

  it.each(['vue', 'sdk'] as const)('/system/dict 字典项详情与编辑字典项支持弹框/抽屉，抽屉保存后同源标签同步 (%s)', async (entry) => {
    const m = mountDual(entry, buildSystemDictPage())
    await vi.waitFor(() => expect(rowEl(m.host, 'enabled', '.dict-items-crud')).toBeTruthy(), { timeout: 8000 })
    expect(m.host.querySelector('.map-probe-enabled')?.textContent || '').toContain('启用')

    // 详情弹框
    rowBtn(m.host, 'enabled', '详情', '.dict-items-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('dialog')?.textContent).toContain('字典值编码'), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    // 编辑抽屉保存 → 同源映射标签更新 + 自动关抽屉
    await clickSwitch(m.host, '编辑：抽屉')
    rowBtn(m.host, 'enabled', '编辑字典项', '.dict-items-crud')!.click()
    await vi.waitFor(() => expect(overlayInput('label', 'drawer')?.value).toBe('启用'), { timeout: 8000 })
    await typeInto(overlayInput('label', 'drawer')!, '抽屉字典新标签')
    await clickOverlayBtn('保存字典项修改', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(m.host.querySelector('.map-probe-enabled')?.textContent || '').toContain('抽屉字典新标签'), { timeout: 10000 })

    // 详情切抽屉
    await clickSwitch(m.host, '详情：抽屉')
    rowBtn(m.host, '抽屉字典新标签', '详情', '.dict-items-crud')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.textContent).toContain('抽屉字典新标签'), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    m.unmount()
  }, 45000)

  it.each(['vue', 'sdk'] as const)('crudSpec 声明示例（/crud-declarative 与 /tree-table-declarative）弹框/抽屉切换 (%s)', async (entry) => {
    const m = mountDual(entry, buildCrudDeclarativePage())
    await vi.waitFor(() => expect(rowEl(m.host, 'AST-1001')).toBeTruthy(), { timeout: 8000 })

    rowBtn(m.host, 'AST-1001', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay('dialog')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'dialog')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    await clickSwitch(m.host, '详情/编辑：抽屉')
    await vi.waitFor(() => expect(rowEl(m.host, 'AST-1001')).toBeTruthy(), { timeout: 8000 })
    rowBtn(m.host, 'AST-1001', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('.vamis-property')?.textContent).toContain('启用'), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    rowBtn(m.host, 'AST-1001', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('title', 'drawer')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('取消', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    m.unmount()

    // 静态细粒度 options：详情弹框 + 编辑抽屉互不串
    const mixed = mountDual(entry, buildCrudDeclarativePage({ presentation: 'dialog', detailPresentation: 'drawer', editPresentation: 'dialog' }))
    await vi.waitFor(() => expect(rowEl(mixed.host, 'AST-1001')).toBeTruthy(), { timeout: 8000 })
    rowBtn(mixed.host, 'AST-1001', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    mixed.unmount()

    // tree-table crudSpec 也具备详情与编辑且可切抽屉
    const tree = mountDual(entry, buildTreeTableDeclarativePage({ presentation: 'drawer' }))
    await vi.waitFor(() => expect(rowEl(tree.host, 'AST-1001')).toBeTruthy(), { timeout: 8000 })
    rowBtn(tree.host, 'AST-1001', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('.vamis-property')).toBeTruthy(), { timeout: 8000 })
    await clickOverlayBtn('关闭', 'drawer')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    rowBtn(tree.host, 'AST-1001', '编辑')!.click()
    await vi.waitFor(() => expect(topOverlay('drawer')?.querySelector('form')).toBeTruthy(), { timeout: 8000 })
    tree.unmount()

    // 配置工厂独立 options 校验（纯函数不依赖挂载）
    const cfg = buildCrudSpecDeclarativeConfig({ presentation: 'drawer', detailPresentation: 'dialog' })
    expect(cfg.presentation).toBe('drawer')
    expect(compileResourceCrud(cfg).type).toBe('crud')
  }, 60000)
})
