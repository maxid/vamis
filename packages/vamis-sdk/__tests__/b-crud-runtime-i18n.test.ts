// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []
const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(async () => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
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
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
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

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; env?: Record<string, unknown>; locale?: string } = {},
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
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string) => string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(host)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => host.remove() })
  return host
}

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string) {
  const value = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: value === key ? '' : String(value) })
  extendLocale(locale, { [key]: `HOST_OVERRIDE_${key}` })
}

function setInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('B-CRUD runtime i18n', () => {
  it('switches empty state, selection bar, aria labels, expand-all and load-more copy live on one SDK instance', async () => {
    const empty = mount(
      { type: 'crud', id: 'bcrud-i18n-empty', source: '${items}', columns: [{ name: 'id', label: 'ID' }] },
      { locale: 'zh-CN', data: { items: [] } },
    )
    await flush()
    expect(empty.host.textContent).toContain('暂无数据')
    empty.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(empty.host.textContent).toContain('No data')
    expect(empty.host.textContent).not.toContain('暂无数据')

    const items = [
      { id: 1, engine: 'Trident', label: '第一行', children: [{ id: 11, engine: 'Child', label: '子行' }] },
      { id: 2, engine: 'WebKit', label: '第二行' },
    ]
    const { host, scoped } = mount(
      {
        type: 'crud',
        id: 'bcrud-i18n-live',
        source: '${items}',
        title: '业务标题保持',
        perPage: 1,
        selectable: true,
        multiple: true,
        keepItemSelectionOnPageChange: true,
        labelField: 'label',
        footerToolbar: ['load-more'],
        columns: [{ name: 'id', label: 'ID' }, { name: 'engine', label: 'Engine' }],
      },
      { locale: 'zh-CN', data: { items } },
    )
    await flush()
    expect(host.textContent).toContain('业务标题保持')
    expect(host.querySelector('.vamis-crud-load-more')?.textContent).toContain('点击加载更多')
    expect(host.querySelector('th .vamis-table__expand-btn')?.getAttribute('aria-label')).toBe('展开全部')

    const check = host.querySelector<HTMLElement>('tbody .vamis-crud-check [data-slot="checkbox"]')!
    check.click()
    await flush()
    expect(host.querySelector('.vamis-crud-selection')?.textContent).toContain('已选2条：')
    expect(host.querySelector('.vamis-crud-selection-clear')?.textContent).toContain('清空')
    expect(host.querySelector('.vamis-crud-selection-value-icon')?.getAttribute('aria-label')).toBe('移除 第一行')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.querySelector('.vamis-crud-selection')?.textContent).toContain('selected 2 items:')
    expect(host.querySelector('.vamis-crud-selection-clear')?.textContent).toContain('Clear')
    expect(host.querySelector('.vamis-crud-selection-value-icon')?.getAttribute('aria-label')).toBe('Remove 第一行')
    expect(host.querySelector('.vamis-crud-load-more')?.textContent).toContain('Click to load more')
    expect(host.querySelector('th .vamis-table__expand-btn')?.getAttribute('aria-label')).toBe('Expand all')
    expect(host.querySelector('.vamis-crud__title')?.textContent).toBe('业务标题保持')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.querySelector('.vamis-crud-selection')?.textContent).toContain('已选2条：')
    expect(host.querySelector('.vamis-crud-load-more')?.textContent).toContain('点击加载更多')
  })

  it('re-translates load failures, honors host overrides and translate, and ignores unknown themeCss', async () => {
    const fetcher = vi.fn(async () => ({ status: 500, msg: '', data: {} }))
    const failing = mount(
      {
        type: 'crud',
        id: 'bcrud-i18n-fail',
        api: '/api/fail',
        columns: [{ name: 'id', label: 'ID' }],
      },
      { locale: 'zh-CN', env: { fetcher } },
    )
    await waitFor(() => failing.host.querySelector('[data-crud-load-error]')?.textContent?.includes('加载失败') === true)
    failing.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(failing.host.querySelector('[data-crud-load-error]')?.textContent).toContain('Load failed')

    overrideLocale('en-US', 'CRUD.runtime.loadFailed')
    const overridden = mount(
      { type: 'crud', id: 'bcrud-i18n-fail2', api: '/api/fail', columns: [{ name: 'id', label: 'ID' }] },
      { locale: 'en-US', env: { fetcher } },
    )
    await waitFor(
      () =>
        overridden.host
          .querySelector('[data-crud-load-error]')
          ?.textContent?.includes('HOST_OVERRIDE_CRUD.runtime.loadFailed') === true,
    )

    const root = mountRoot(
      { type: 'crud', id: 'bcrud-i18n-root', source: '${items}', columns: [{ name: 'id', label: 'ID' }] },
      {
        locale: 'zh-CN',
        translate: (key) => (key === 'placeholder.noData' ? 'HOST_NO_DATA' : key),
      },
    )
    await flush()
    expect(root.textContent).toContain('HOST_NO_DATA')
    expect(root.textContent).not.toContain('暂无数据')

    const styled = mount(
      {
        type: 'crud',
        id: 'bcrud-i18n-style',
        source: '${items}',
        title: '业务标题不翻译',
        columns: [{ name: 'id', label: 'ID' }],
        themeCss: {
          baseControlClassName: { background: 'rgb(1, 2, 3)' },
          crudThemeControlClassName: { background: 'rgb(4, 5, 6)' },
        },
        wrapperCustomStyle: { root: { 'letter-spacing': '9px' } },
      },
      { locale: 'zh-CN', data: { items: [{ id: 1 }] } },
    )
    await flush()
    expect(document.getElementById('amis-bcrud-i18n-style')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-bcrud-i18n-style')).toBeNull()
    expect(styled.host.innerHTML).not.toContain('baseControlClassName')
    expect(styled.host.innerHTML).not.toContain('crudThemeControlClassName')
    expect(styled.host.innerHTML).not.toContain('wrapperCustomStyle')
    styled.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(styled.host.querySelector('.vamis-crud__title')?.textContent).toBe('业务标题不翻译')
  })

  it('switches quick-save heading/buttons and API-required alerts live', async () => {
    const alert = vi.fn()
    const notify = vi.fn()
    const state = { rows: [{ id: 1, engine: 'Trident' }], gets: 0 }
    const fetcher = vi.fn(async (api: any, data: any) => {
      if (String(api?.url || '').includes('bulkUpdate')) return { status: 0, msg: '', data: {} }
      state.gets += 1
      return { status: 0, msg: '', data: { items: state.rows, rows: state.rows, total: state.rows.length } }
    })
    const { host, scoped } = mount(
      {
        type: 'crud',
        id: 'bcrud-i18n-quick',
        name: 'crudQuickI18n',
        syncLocation: false,
        api: '/api/mock2/sample',
        quickSaveApi: 'post:/api/mock2/sample/bulkUpdate',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: true },
        ],
      },
      { locale: 'zh-CN', env: { fetcher, notify, alert } },
    )
    await waitFor(() => host.textContent?.includes('Trident') === true)
    ;(host.querySelector('.vamis-field-quick-edit-btn') as HTMLElement).click()
    const input = await vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(el).toBeTruthy()
      return el!
    })
    setInput(input, 'Vamis')
    await flush()
    const buttons = document.querySelectorAll<HTMLButtonElement>('.vamis-quick-edit-popover__footer [data-slot="button"]')
    buttons[buttons.length - 1].click()
    await waitFor(() => host.querySelector('.vamis-crud__heading') !== null)
    const heading = host.querySelector('.vamis-crud__heading')!
    expect(heading.textContent).toContain('当前有 1 条记录修改但没有提交')
    expect(heading.textContent).toContain('提交')
    expect(heading.textContent).toContain('放弃')

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    const headingEn = host.querySelector('.vamis-crud__heading')!
    expect(headingEn.textContent).toContain('There are 1 records modified but not submitted')
    expect(headingEn.textContent).toContain('Submit')
    expect(headingEn.textContent).toContain('Discard')

    // 未配置 quickSaveApi 时，程序调用 submitQuickEdit 走运行时 required 提示并可随语言切换。
    const noApi = mount(
      {
        type: 'crud',
        id: 'bcrud-i18n-noapi',
        name: 'crudNoApi',
        source: '${items}',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: true },
        ],
      },
      { locale: 'zh-CN', data: { items: [{ id: 1, engine: 'Trident' }] }, env: { alert } },
    )
    await flush()
    ;(noApi.host.querySelector('.vamis-field-quick-edit-btn') as HTMLElement).click()
    const noApiInput = await vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(el).toBeTruthy()
      return el!
    })
    setInput(noApiInput, 'Changed')
    await flush()
    const popButtons = document.querySelectorAll<HTMLButtonElement>(
      '.vamis-quick-edit-popover__footer [data-slot="button"]',
    )
    popButtons[popButtons.length - 1].click()
    await flush()
    await noApi.scoped.doAction({ actionType: 'submitQuickEdit', componentId: 'bcrud-i18n-noapi' })
    await flush()
    expect(alert).toHaveBeenLastCalledWith('快速保存需要配置 quickSaveApi！')
    noApi.scoped.updateProps({ locale: 'en-US' })
    await flush()
    await noApi.scoped.doAction({ actionType: 'submitQuickEdit', componentId: 'bcrud-i18n-noapi' })
    await flush()
    expect(alert).toHaveBeenLastCalledWith('quickSaveApi is required for quick save!')

    // 未配置 quickSaveItemApi 时，saveImmediately 单行编辑提示。
    const noItemApi = mount(
      {
        type: 'crud',
        id: 'bcrud-i18n-noitemapi',
        source: '${items}',
        columns: [
          { name: 'id', label: 'ID' },
          {
            name: 'grade',
            label: 'Grade',
            quickEdit: { mode: 'inline', type: 'input-text', saveImmediately: true },
          },
        ],
      },
      { locale: 'zh-CN', data: { items: [{ id: 1, grade: 'A' }] }, env: { alert } },
    )
    await flush()
    const inline = noItemApi.host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
    setInput(inline, 'B')
    await flush()
    expect(alert).toHaveBeenLastCalledWith('快速保存单条数据需要配置 quickSaveItemApi！')
    noItemApi.scoped.updateProps({ locale: 'en-US' })
    await flush()
    const inline2 = noItemApi.host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
    setInput(inline2, 'C')
    await flush()
    expect(alert).toHaveBeenLastCalledWith('quickSaveItemApi is required to save a single row!')
  })
})
