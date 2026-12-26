import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...(env || {}),
  })
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 5) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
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

function buttonByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find(
    (button) => (button.textContent || '').trim().includes(text),
  ) as HTMLButtonElement | undefined
}

function setInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function sampleState(rows: Array<Record<string, any>>) {
  return {
    rows: rows.map((row) => ({ ...row })),
    gets: 0,
    posts: [] as Array<{ url: string; data: any; method?: string }>,
    failSave: false,
  }
}

function sampleFetcher(state: ReturnType<typeof sampleState>) {
  return vi.fn(async (api: any, data: any) => {
    const url = String(api?.url || '')
    const method = String(api?.method || 'get').toLowerCase()
    if (url.includes('/sample/bulkUpdate')) {
      state.posts.push({ url, data: { ...(data || {}) }, method })
      if (state.failSave) return { status: 500, msg: '保存失败啦', data: {} }
      if (Array.isArray(data?.rows)) {
        state.rows = state.rows.map((row) => {
          const hit = data.rows.find((item: any) => String(item.id) === String(row.id))
          return hit ? { ...hit } : row
        })
      }
      return { status: 0, msg: '保存成功', data: { saved: 1 } }
    }
    if (url.includes('/sample/') && method !== 'get') {
      state.posts.push({ url, data: { ...(data || {}) }, method })
      if (state.failSave) return { status: 500, msg: '单条保存失败', data: {} }
      const id = url.split('/').pop()
      state.rows = state.rows.map((row) =>
        String(row.id) === String(id) ? { ...row, ...(data?.item || {}) } : row,
      )
      return { status: 0, msg: '保存成功', data: { saved: 1 } }
    }
    state.gets += 1
    const page = Number(data?.page || 1)
    const perPage = Number(data?.perPage || 10)
    const start = (page - 1) * perPage
    const items = state.rows.slice(start, start + perPage).map((row) => ({ ...row }))
    return {
      status: 0,
      msg: '',
      data: { items, rows: items, total: state.rows.length, count: state.rows.length },
    }
  })
}

describe('CRUD matchFunc', () => {
  const items = [
    { id: 1, grade: 'A' },
    { id: 2, grade: 'B' },
  ]

  it('只在 env.trusted 时编译字符串函数，并传入 items/itemsRaw/options', async () => {
    const schema = {
      type: 'crud',
      name: 'crudMatch',
      loadDataOnce: true,
      loadDataOnceFetchOnFilter: false,
      columns: [
        { name: 'id', label: 'ID' },
        { name: 'grade', label: 'Grade' },
      ],
      matchFunc:
        'return items.filter(item => item.id === 1 && options.query.grade === "Z" && Array.isArray(itemsRaw))',
    }
    const untrusted = mount(schema, { items })
    const untrustedCrud = untrusted.scoped.getComponentByName('crudMatch') as {
      reload: (extra?: Record<string, unknown>) => Promise<void>
    }
    await flush()
    await untrustedCrud.reload({ grade: 'Z' })
    await flush()
    expect(untrusted.host.textContent).toContain('暂无数据')

    const trusted = mount(schema, { items }, { trusted: true })
    const trustedCrud = trusted.scoped.getComponentByName('crudMatch') as {
      reload: (extra?: Record<string, unknown>) => Promise<void>
    }
    await flush()
    await trustedCrud.reload({ grade: 'Z' })
    await flush()
    expect(trusted.host.textContent).toContain('A')
    expect(trusted.host.textContent).not.toContain('B')
  })

  it('options.matchSorter 支持按列模糊匹配', async () => {
    const rows = [
      { id: 1, engine: 'Trident' },
      { id: 2, engine: 'WebKit' },
      { id: 3, engine: 'Gecko' },
    ]
    const { host, scoped } = mount(
      {
        type: 'crud',
        name: 'crudMatchSorter',
        loadDataOnce: true,
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine' },
        ],
        matchFunc:
          'return options.query.engine ? options.matchSorter(items, options.query.engine, { keys: ["engine"], threshold: options.matchSorter.rankings.CONTAINS }) : items',
      },
      { items: rows },
      { trusted: true },
    )
    const crud = scoped.getComponentByName('crudMatchSorter') as {
      reload: (extra?: Record<string, unknown>) => Promise<void>
    }
    await flush()
    await crud.reload({ engine: 'tri' })
    await flush()
    expect(host.textContent).toContain('Trident')
    expect(host.textContent).not.toContain('WebKit')
    expect(host.textContent).not.toContain('Gecko')
  })

  it('filter 表单提交会重新过滤列表（未配置 name 也回落到 crudTarget）', async () => {
    const { host } = mount(
      {
        type: 'crud',
        loadDataOnce: true,
        loadDataOnceFetchOnFilter: false,
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine' },
        ],
        filter: {
          body: [{ type: 'input-text', name: 'engine', label: 'Engine' }],
          actions: [{ type: 'submit', label: '查询' }],
        },
      },
      {
        items: [
          { id: 1, engine: 'Trident' },
          { id: 2, engine: 'WebKit' },
        ],
      },
    )
    await flush()
    expect(host.querySelectorAll('tbody tr').length).toBe(2)
    const filter = host.querySelector('.vamis-crud-filter') as HTMLElement
    const input = filter.querySelector('input.vamis-text-control__native') as HTMLInputElement
    setInput(input, 'tri')
    buttonByText(filter, '查询')!.click()
    await waitFor(() => host.querySelectorAll('tbody tr').length === 1)
    expect(host.querySelector('tbody')?.textContent).toContain('Trident')
  })
})

describe('CRUD quickSaveApi / quickSaveItemApi', () => {
  const rows = [
    { id: 1, engine: 'Trident', grade: 'A' },
    { id: 2, engine: 'WebKit', grade: 'B' },
  ]

  it('弹层 quickEdit 改动进入未提交栏，quickSaveApi 成功后刷新并清空', async () => {
    const state = sampleState(rows)
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudBulk',
        syncLocation: false,
        api: '/api/mock2/sample',
        quickSaveApi: 'post:/api/mock2/sample/bulkUpdate',
        onEvent: {
          quickSaveSucc: {
            actions: [
              {
                actionType: 'toast',
                args: { msg: 'quickSaveSucc:${event.data.rows.length}:${event.data.indexes.length}' },
              },
            ],
          },
        },
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: true },
        ],
      },
      undefined,
      { fetcher: sampleFetcher(state), notify },
    )
    await waitFor(() => host.textContent?.includes('Trident') === true)
    expect(host.querySelector('.vamis-crud__heading')).toBeNull()

    ;(host.querySelector('.vamis-field-quick-edit-btn') as HTMLElement).click()
    const input = await vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(el).toBeTruthy()
      return el!
    })
    setInput(input, 'Vamis')
    await flush()
    const buttons = document.querySelectorAll<HTMLButtonElement>(
      '.vamis-quick-edit-popover__footer [data-slot="button"]',
    )
    buttons[buttons.length - 1].click()
    await flush()

    const heading = await vi.waitFor(() => {
      const el = host.querySelector('.vamis-crud__heading') as HTMLElement
      expect(el).toBeTruthy()
      return el
    })
    expect(heading.textContent).toContain('当前有 1 条记录修改但没有提交')
    const beforeGets = state.gets
    buttonByText(heading, '提交')!.click()
    await waitFor(() => state.posts.length === 1)

    const post = state.posts[0]
    expect(post.url).toContain('/api/mock2/sample/bulkUpdate')
    expect(post.method).toBe('post')
    expect(post.data.rows[0].engine).toBe('Vamis')
    expect(post.data.rowsDiff[0]).toMatchObject({ id: 1, engine: 'Vamis' })
    expect(post.data.indexes).toEqual(['0'])
    expect(post.data.rowsOrigin[0].engine).toBe('Trident')
    expect(post.data.ids).toBe('1')
    expect(Array.isArray(post.data.unModifiedItems)).toBe(true)

    await waitFor(() => state.gets > beforeGets)
    await waitFor(() => host.querySelector('.vamis-crud__heading') === null)
    await waitFor(() => host.textContent?.includes('Vamis') === true)
    expect(notify).toHaveBeenCalledWith('success', '保存成功')
    expect(
      notify.mock.calls.some(
        (call) => call[0] === 'info' && call[1] === 'quickSaveSucc:1:1',
      ),
    ).toBe(true)
  })

  it('quickSaveApi 失败保留未提交状态并派发 quickSaveFail', async () => {
    const state = sampleState(rows)
    const notify = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      {
        type: 'crud',
        name: 'crudFail',
        syncLocation: false,
        api: '/api/mock2/sample',
        quickSaveApi: 'post:/api/mock2/sample/bulkUpdate',
        onEvent: {
          quickSaveFail: {
            actions: [
              {
                actionType: 'toast',
                args: { msg: 'quickSaveFail:${event.data.error}' },
              },
            ],
          },
        },
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: true },
        ],
      },
      undefined,
      { fetcher: sampleFetcher(state), notify },
    )
    mounts.push(scoped)
    state.failSave = true
    await waitFor(() => host.textContent?.includes('Trident') === true)
    ;(host.querySelector('.vamis-field-quick-edit-btn') as HTMLElement).click()
    const input = await vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(el).toBeTruthy()
      return el!
    })
    setInput(input, 'Broken')
    await flush()
    const buttons = document.querySelectorAll<HTMLButtonElement>(
      '.vamis-quick-edit-popover__footer [data-slot="button"]',
    )
    buttons[buttons.length - 1].click()
    await flush()
    const heading = await vi.waitFor(() => {
      const el = host.querySelector('.vamis-crud__heading') as HTMLElement
      expect(el).toBeTruthy()
      return el
    })
    const gets = state.gets
    buttonByText(heading, '提交')!.click()
    await waitFor(() => state.posts.length === 1)
    await waitFor(() => notify.mock.calls.some((call) => call[0] === 'error'))
    expect(notify).toHaveBeenCalledWith('error', '保存失败啦')
    expect(host.querySelector('.vamis-crud__heading')).toBeTruthy()
    expect(state.gets).toBe(gets)
    expect(
      notify.mock.calls.some(
        (call) => call[0] === 'info' && String(call[1]).includes('quickSaveFail:'),
      ),
    ).toBe(true)
  })

  it('saveImmediately 走 quickSaveItemApi 并发送 item/modified/origin', async () => {
    const state = sampleState(rows)
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudItem',
        syncLocation: false,
        api: '/api/mock2/sample',
        quickSaveItemApi: 'post:/api/mock2/sample/$id',
        columns: [
          { name: 'id', label: 'ID' },
          {
            name: 'grade',
            label: 'Grade',
            quickEdit: {
              mode: 'inline',
              type: 'input-text',
              saveImmediately: true,
              resetOnFailed: true,
            },
          },
        ],
      },
      undefined,
      { fetcher: sampleFetcher(state), notify },
    )
    await waitFor(() => host.querySelectorAll('tbody tr').length === 2)
    const input = host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
    expect(input.value).toBe('A')
    setInput(input, 'B')
    await waitFor(() => state.posts.length === 1)
    const first = state.posts[0]
    expect(first.url).toContain('/api/mock2/sample/1')
    expect(first.method).toBe('post')
    expect(first.data.grade).toBe('B')
    expect(first.data.item).toMatchObject({ id: 1, grade: 'B' })
    expect(first.data.modified).toMatchObject({ id: 1, grade: 'B' })
    expect(first.data.origin).toMatchObject({ id: 1, grade: 'A' })
    await waitFor(() => state.gets >= 2)
    await waitFor(() => {
      const next = host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
      return next?.value === 'B'
    })
    expect(host.querySelector('.vamis-crud__heading')).toBeNull()
    expect(notify).toHaveBeenCalledWith('success', '保存成功')

    // 失败 + resetOnFailed：恢复原值
    state.failSave = true
    const current = host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
    setInput(current, 'C')
    await waitFor(() => state.posts.length === 2)
    await waitFor(() => notify.mock.calls.some((call) => call[0] === 'error'))
    expect(notify).toHaveBeenCalledWith('error', '单条保存失败')
    await waitFor(() => {
      const next = host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
      return next?.value === 'B'
    })
  })
})

describe('CRUD headerToolbar keywords', () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    engine: `Engine ${i + 1}`,
    keywords: i % 2 ? 'odd' : 'even',
  }))

  it('渲染 statistics / switch-per-page / reload / pagination / filter-toggler / bulkActions', async () => {
    const state = sampleState(rows)
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudToolbar',
        syncLocation: false,
        api: '/api/mock2/sample',
        perPage: 10,
        filterTogglable: true,
        filter: {
          body: [{ type: 'input-text', name: 'keywords', label: '关键字' }],
        },
        bulkActions: [{ type: 'button', label: '批量删除' }],
        headerToolbar: [
          'statistics',
          'bulkActions',
          'switch-per-page',
          'reload',
          'pagination',
          'filter-toggler',
        ],
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine' },
        ],
      },
      undefined,
      { fetcher: sampleFetcher(state) },
    )
    await waitFor(() => host.textContent?.includes('Engine 1') === true)
    const head = host.querySelector('.vamis-table__head-toolbar') as HTMLElement
    expect(head).toBeTruthy()
    expect(head.textContent).toContain('1/3 共：30 项')
    expect(head.textContent).toContain('批量删除')
    expect(head.textContent).not.toContain('已选')
    expect(head.querySelector('[data-vamis-crud-per-page]')).toBeTruthy()
    expect(head.querySelector('[data-pagination]')).toBeTruthy()
    expect(host.querySelector('.vamis-crud-filter')).toBeTruthy()

    // filter-toggler 切换筛选表单
    buttonByText(head, '筛选')!.click()
    await flush()
    expect(host.querySelector('.vamis-crud-filter')).toBeNull()
    buttonByText(head, '筛选')!.click()
    await flush()
    expect(host.querySelector('.vamis-crud-filter')).toBeTruthy()

    // reload 关键字按钮重拉
    const gets = state.gets
    const reloadBtn = ([...head.querySelectorAll('button')].find(
      (button) => button.querySelector('.fa-sync') && !button.disabled,
    ) ||
      [...head.querySelectorAll('button')].find(
        (button) => !(button.textContent || '').trim() && !button.disabled,
      )) as HTMLButtonElement
    expect(reloadBtn).toBeTruthy()
    reloadBtn.click()
    await waitFor(() => state.gets > gets)
  })

  it('显式 headerToolbar: [] 隐藏 bulkActions 与默认顶栏', async () => {
    const state = sampleState(rows.slice(0, 2))
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudNoHead',
        syncLocation: false,
        api: '/api/mock2/sample',
        bulkActions: [{ type: 'button', label: '批量删除' }],
        headerToolbar: [],
        columnsTogglable: false,
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine' },
        ],
      },
      undefined,
      { fetcher: sampleFetcher(state) },
    )
    await waitFor(() => host.textContent?.includes('Engine 1') === true)
    expect(host.querySelector('.vamis-table__head-toolbar')).toBeNull()
    expect(host.textContent).not.toContain('批量删除')
  })

  it('load-more 追加下一页并显示没有更多', async () => {
    const state = sampleState(rows.slice(0, 20))
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudMore',
        syncLocation: false,
        api: '/api/mock2/sample',
        perPage: 10,
        headerToolbar: ['load-more'],
        footerToolbar: [],
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine' },
        ],
      },
      undefined,
      { fetcher: sampleFetcher(state) },
    )
    await waitFor(() => host.querySelectorAll('tbody tr').length === 10)
    const more = host.querySelector('.vamis-crud-load-more') as HTMLElement
    expect(more.textContent).toContain('点击加载更多')
    more.click()
    await waitFor(() => host.querySelectorAll('tbody tr').length === 20)
    await waitFor(() => host.querySelector('.vamis-crud-load-more')?.textContent?.includes('没有更多数据了') === true)
  })

  it('CRUD.reload 与 Form.reload 保持通用传参语义（不丢弃非筛选字段或 form.data 映射字段）', async () => {
    const seenUrls: string[] = []
    const fetcher = vi.fn(async (api: { url?: string }) => {
      seenUrls.push(String(api.url || ''))
      return { status: 0, msg: '', data: { items: [{ id: 1, engine: 'A' }], total: 1 } }
    })
    const { host, scoped } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'crud',
            name: 'targetCrudGeneral',
            api: '/api/general-reload',
            filter: { body: [{ type: 'input-text', name: 'orderNo', label: '订单号' }] },
            columns: [{ name: 'id', label: 'ID' }, { name: 'engine', label: 'Engine' }],
          },
          {
            type: 'form',
            name: 'reloadSourceForm',
            data: { extraParam: 'mappedVal' },
            reload: 'targetCrudGeneral',
            body: [{ type: 'input-text', name: 'title', label: '标题' }],
            actions: [{ type: 'submit', label: '提交联动' }],
          },
        ],
      },
      undefined,
      { fetcher },
    )
    await waitFor(() => host.textContent?.includes('A') === true)
    await flush()

    // 1) 外部直接调 CRUD.reload 携带非 filter/列名的参数，应原样进入列表请求 query
    const crud = scoped.getComponentByName('targetCrudGeneral') as { reload: (extra?: Record<string, unknown>) => Promise<void> }
    seenUrls.length = 0
    await crud.reload({ scene: 'customExternal' })
    await flush()
    expect(seenUrls.some((u) => u.includes('scene=customExternal'))).toBe(true)

    // 2) Form reload 传完整 store.data（包含 form.data 声明的 extraParam），不被裁剪
    const form = scoped.getComponentByName('reloadSourceForm') as { submit?: (close?: boolean) => Promise<boolean>; doAction?: (a: { actionType: string }) => Promise<void> } | undefined
    seenUrls.length = 0
    if (form && typeof form.submit === 'function') {
      await form.submit(false)
    } else {
      buttonByText(host, '提交联动')!.click()
    }
    await waitFor(() => seenUrls.some((u) => u.includes('extraParam=mappedVal')))
    expect(seenUrls.some((u) => u.includes('extraParam=mappedVal'))).toBe(true)
  })
})
