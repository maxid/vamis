import { describe, expect, it } from 'vitest'
import { compilePageLayout, type PageLayoutConfig } from '../src/layouts/page'
import { compileResourcePage, type ResourceBinding, type ResourcePattern } from '../src/patterns/resource-management'
import { createExceptionPageTemplate, createProfilePageTemplate, createResultTemplate } from '../src/presets/profile-status'

describe('§8.6 页面外框', () => {
  it('未指定布局时直接生成独立的普通 page，说明和主操作进入 Page 原生槽位', () => {
    const config = {
      title: '概览', description: '本月数据',
      toolbar: [{ type: 'button', label: '刷新', actionType: 'reload' }],
      body: { type: 'tpl', tpl: '统计' },
    } as const satisfies PageLayoutConfig
    const page = compilePageLayout(config)
    expect(page).toStrictEqual({
      type: 'page', title: '概览', subTitle: '本月数据',
      toolbar: config.toolbar, body: config.body,
      className: 'vamis-pro-page',
    })
    expect(compilePageLayout({ ...config, pageChrome: false })).toStrictEqual({
      type: 'page', title: '概览', subTitle: '本月数据',
      toolbar: config.toolbar, body: config.body,
    })
    expect(page.body).not.toBe(config.body)
    expect(page.toolbar[0]).not.toBe(config.toolbar[0])
    expect(compilePageLayout({ ...config, layout: 'page' })).toStrictEqual(JSON.parse(JSON.stringify(page)))
  })

  it('拒绝未知布局、错配的 mode 以及不能序列化的槽位，不静默退回空白页', () => {
    for (const layout of ['side', 'login', null, 'unknown']) {
      expect(() => compilePageLayout({ layout } as never)).toThrow(/UNSUPPORTED_PATTERN: layout/)
    }
    expect(() => compilePageLayout({ mode: 'unknown' } as never)).toThrow(/UNSUPPORTED_PATTERN: mode/)
    expect(() => compilePageLayout({ body: { type: 'button', onClick() {} } })).toThrow(/INVALID_FIELDS/)
  })

  it('列表将查询与分页放在内容两侧；CRUD 由同一实例管理筛选、工具栏与分页', () => {
    const query = { type: 'form', body: [{ type: 'input-text', name: 'code' }] }
    const toolbar = [{ type: 'button', label: '导出' }]
    const pagination = { type: 'pagination', total: 15 }
    const layout = { layout: 'list', query, toolbar, pagination } as const
    const cards = { type: 'cards', source: '${devices}' }
    expect(compilePageLayout({ ...layout, body: cards })).toStrictEqual({
      type: 'page', toolbar, body: [query, cards, pagination], className: 'vamis-pro-page',
    })
    const crud = { type: 'crud', api: { method: 'get', operation: 'devices.list' }, columns: [{ name: 'code' }] }
    expect(compilePageLayout({ ...layout, body: crud })).toStrictEqual({
      type: 'page', body: { ...crud, filter: query, headerToolbar: toolbar, footerToolbar: [pagination], className: 'vamis-pro-crud' },
      className: 'vamis-pro-page',
    })
    expect(compilePageLayout({ ...layout, body: crud, pageChrome: false })).toStrictEqual({
      type: 'page', body: { ...crud, filter: query, headerToolbar: toolbar, footerToolbar: [pagination] },
    })
  })

  it('普通分组和分步表单复用同一组字段，单表单带底栏，分步只由 Wizard 托管提交', () => {
    const sections = [
      { title: '身份', body: [{ type: 'input-text', name: 'name' }] },
      { title: '联系方式', body: { type: 'input-email', name: 'email' } },
    ] as const
    const page = compilePageLayout({ layout: 'form', groups: sections })
    expect(page.body).toMatchObject({
      type: 'form', title: false,
      body: sections.map((group) => ({ type: 'fieldset', ...group })),
      actions: [{ type: 'button', actionType: 'goBack' }, { type: 'submit', level: 'primary' }],
    })
    const form = { type: 'form', api: '/api/save', body: [{ type: 'input-text', name: 'name' }] }
    expect(compilePageLayout({ layout: 'form', body: form }).body).toMatchObject(form)
    const wizard = compilePageLayout({ layout: 'wizard', steps: sections })
    expect(wizard.body).toStrictEqual({ type: 'wizard', steps: sections })
    expect(() => compilePageLayout({ layout: 'wizard', steps: [] })).toThrow(/INVALID_FIELDS: steps/)
    expect(() => compilePageLayout({ layout: 'form', groups: [{}] } as never)).toThrow('groups[0].body')
  })

  it('工作台把指标卡与图表分区，省略图表时只剩指标卡', () => {
    const metrics = [
      { title: '设备', body: '${count}' },
      { type: 'panel', title: '待审', body: '${pending}' },
    ]
    const charts = { type: 'panel', title: '趋势', body: { type: 'chart', config: { type: 'line', data: [] } } }
    const page = compilePageLayout({ layout: 'dashboard', title: '工作台', metrics, charts })
    expect(page).toMatchObject({
      type: 'page', title: '工作台',
      body: {
        type: 'container',
        body: [
          { type: 'grid', columns: [{ md: 6, xs: 12 }, { md: 6, xs: 12 }] },
          charts,
        ],
      },
    })
    const dashboard = page.body as { body: { body: unknown[]; columns: { body: unknown }[] }[] }
    expect(dashboard.body[0].columns[0].body).toMatchObject({ type: 'panel', title: '设备', body: '${count}' })
    expect(dashboard.body[1]).toEqual(charts)
    expect((compilePageLayout({ layout: 'dashboard', metrics }).body as { body: unknown[] }).body).toHaveLength(1)
    expect(() => compilePageLayout({ layout: 'dashboard', metrics: [] })).toThrow(/INVALID_FIELDS: metrics/)
    expect(() => compilePageLayout({ layout: 'dashboard', metrics, charts: { type: 'chart' }, body: 'x' } as never))
      .toThrow(/UNSUPPORTED_PATTERN: body/)
  })

  it('左右分栏、左树右表和设置页都输出响应式 Grid，缺槽位或错布局失败', () => {
    const left = { type: 'crud', source: '${devices}', columns: [{ name: 'code' }] }
    const right = { type: 'property', items: [{ label: '编号', content: '${code}' }] }
    const tree = { type: 'input-tree', name: 'dept', options: [{ label: '总部', value: 'hq' }] }
    const table = { type: 'crud', source: '${rows}', columns: [{ name: 'name' }] }
    const nav = { type: 'nav', stacked: true, links: [{ label: '账号', to: '/settings/account' }] }
    const pane = { type: 'form', body: [{ type: 'input-text', name: 'name' }] }

    const split = compilePageLayout({ layout: 'split', left, right })
    expect(split.body).toMatchObject({
      type: 'grid',
      columns: [
        { md: 4, xs: 12, body: left },
        { md: 8, xs: 12, body: right },
      ],
    })
    expect(compilePageLayout({ layout: 'tree-table', tree, table }).body).toMatchObject({
      type: 'grid',
      columns: [
        { md: 3, xs: 12, body: tree },
        { md: 9, xs: 12, body: table },
      ],
    })
    expect(compilePageLayout({ layout: 'settings', aside: nav, body: pane }).body).toMatchObject({
      type: 'grid',
      columns: [
        { md: 3, xs: 12, body: nav },
        { md: 9, xs: 12, body: pane },
      ],
    })
    expect(() => compilePageLayout({ layout: 'split', left } as never)).toThrow(/INVALID_FIELDS: right/)
    expect(() => compilePageLayout({ layout: 'tree-table', left, right } as never)).toThrow(/INVALID_FIELDS: tree/)
    expect(() => compilePageLayout({ layout: 'tree-table', table } as never)).toThrow(/INVALID_FIELDS: tree/)
    expect(() => compilePageLayout({ layout: 'settings', body: pane } as never)).toThrow(/INVALID_FIELDS: aside/)
    expect(() => compilePageLayout({ layout: 'split', left, right, metrics: [] } as never)).toThrow(/UNSUPPORTED_PATTERN: metrics/)
  })

  it('详情以 Property 展示只读字段，关联列表沿用页面数据，返回按钮可覆盖', () => {
    const data = { code: 'A10' }
    const items = [{ label: '编号', content: '${code}' }]
    const related = { type: 'table', columns: [{ name: 'event' }] }
    const page = compilePageLayout({ layout: 'detail', title: '设备', data, items, related })
    expect(page).toMatchObject({
      type: 'page', title: '设备', data,
      toolbar: [{ type: 'button', actionType: 'goBack' }],
      body: [{ type: 'property', items }, related],
    })
    const back = { type: 'button', label: '返回清单', actionType: 'link', link: '/devices' }
    expect(compilePageLayout({ layout: 'detail', items, back }).toolbar).toStrictEqual([back])
    expect(() => compilePageLayout({ layout: 'detail', items: [] })).toThrow(/INVALID_FIELDS: items/)
  })

  it('个人中心、结果和异常布局沿用模板参数，默认带 Pro 页面外壳类，pageChrome: false 与原模板完全兼容', () => {
    const account = { profile: { url: '/profile' }, password: { url: '/password' } }
    expect(compilePageLayout({ layout: 'profile', ...account }).className).toBe('vamis-profile-page vamis-pro-page')
    expect(compilePageLayout({ layout: 'profile', ...account, pageChrome: false })).toStrictEqual(createProfilePageTemplate(account))
    for (const kind of ['success', 'error', 'warning', 'info'] as const) {
      const result = { kind, actions: [{ label: '首页', url: '/home' }] }
      expect(compilePageLayout({ layout: 'result', ...result, pageChrome: false })).toStrictEqual(createResultTemplate(result))
      expect(compilePageLayout({ layout: 'result', ...result }).className).toContain('vamis-pro-page')
    }
    for (const kind of ['403', '404', '500'] as const) {
      expect(compilePageLayout({ layout: 'exception', kind, pageChrome: false })).toStrictEqual(createExceptionPageTemplate({ kind }))
      expect(compilePageLayout({ layout: 'exception', kind }).className).toContain('vamis-pro-page')
    }
  })
})

describe('§8.2 资源页配置', () => {
  const pattern: ResourcePattern = {
    pattern: 'resource-management', version: 1, resource: 'Device',
    list: { columns: ['serial', 'status'], filters: ['status'] },
    detail: { presentation: 'drawer', source: 'currentRow' },
  }
  const binding: ResourceBinding = {
    resource: 'Device', title: '设备',
    fields: { serial: '序列号', status: '状态' },
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
    operations: { list: { method: 'get', operation: 'devices.list' } },
  }

  it('原编译器只接受一种 GET 绑定，SDK 输出不得残留 url 键', () => {
    const result = compileResourcePage(pattern, binding)
    const body = result.body as { api?: unknown }
    expect(body.api).toStrictEqual({ method: 'get', operation: 'devices.list' })
    expect(body.api).not.toHaveProperty('url')
    for (const list of [
      { method: 'get', operation: 'devices.list', url: '/api/devices' },
      { method: 'post', operation: 'devices.list' },
      { method: 'get', operation: 'devices..list' },
      { method: 'get', operation: '${operation}' },
      { method: 'get', operation: '' },
    ]) {
      expect(() => compileResourcePage(pattern, { ...binding, operations: { list: list as never } }))
        .toThrow(/UNBOUND_OPERATION: operations\.list/)
    }
  })

  it('单对象 resource 默认 list，省略 fields 时只按列与筛选键补标签；抽屉不展示其它字段', () => {
    const page = { mode: 'resource', resource: 'Device', title: '设备' } as const
    const config = {
      ...page, fields: binding.fields, list: { ...pattern.list, operation: 'devices.list' },
      detail: { presentation: 'drawer' },
      labels: binding.labels,
    } as const satisfies PageLayoutConfig
    expect(compilePageLayout(config)).toStrictEqual(compileResourcePage(pattern, binding))
    const http = compilePageLayout({
      ...page, layout: 'list', detail: config.detail,
      list: { url: '/api/devices', columns: ['serial'], filters: ['status'] },
    })
    expect(http.body).toMatchObject({
      type: 'crud',
      api: { method: 'get', url: '/api/devices' },
      filter: { body: [{ name: 'status', label: 'status' }] },
      columns: [
        { name: 'serial', label: 'serial' },
        { type: 'operation', buttons: [{
          actionType: 'drawer', drawer: { body: { items: [{ label: 'serial', content: '${serial}' }] } },
        }] },
      ],
    })
    expect(JSON.parse(JSON.stringify(http))).toStrictEqual(http)
  })

  const resource = {
    mode: 'resource', resource: 'Device', title: '设备', fields: binding.fields,
    list: { ...pattern.list, url: '/api/devices' },
  } as const

  it('不丢弃越权配置、错误字段或未知操作，错误路径仍指向作者配置', () => {
    const { list } = resource
    for (const [patch, diagnostic] of [
      [{ layout: 'dashboard' }, 'UNSUPPORTED_PATTERN: layout'],
      [{ api: '/other' }, 'UNSUPPORTED_PATTERN: api'],
      [{ list: { ...list, onClick: 'x' } }, 'UNSUPPORTED_PATTERN: list.onClick'],
      [{ list: { ...list, operation: 'devices.list' } }, 'UNBOUND_OPERATION: list'],
      [{ list: { ...list, url: '//other/devices' } }, 'UNBOUND_OPERATION: list'],
      [{ list: { ...list, method: 'post' } }, 'UNBOUND_OPERATION: list'],
      [{ detail: { presentation: 'drawer', api: '/other' } }, 'UNSUPPORTED_PATTERN: detail.api'],
      [{ fields: { serial: '序列号' } }, 'UNKNOWN_FIELD: list.columns[1]'],
      [{ fields: null }, 'INVALID_FIELDS: fields'],
      [{ fields: { serial: {}, status: '状态' } }, 'INVALID_FIELDS: fields.serial'],
      [{ actions: [{ operation: 'delete' }] }, 'UNBOUND_OPERATION: actions[0].operation'],
      [{ actions: [{ operation: 'approve' }] }, 'UNBOUND_OPERATION: operations.approve'],
      [{ operations: { delete: {} } }, 'UNSUPPORTED_PATTERN: operations.delete'],
    ] as const) {
      expect(() => compilePageLayout({ ...resource, ...patch } as never)).toThrow(diagnostic)
    }
  })

  it('仅显式启用已绑定的审核，沿用权限、版本、行主键、枚举词包与写入白名单', () => {
    const approve = {
      method: 'patch', url: '/api/devices/{id}/approve',
      when: { field: 'status', from: ['pending'] },
      permission: 'device.approve', permissionFlag: 'canApprove', versionField: 'revision',
      confirm: { title: '确认审核', notice: '后端将复核状态', confirmText: '审核', cancelText: '取消' },
    } as const
    const bound = {
      ...resource, primaryKey: 'serial', allowedPermissions: ['device.approve'],
      enums: { status: ['pending'] }, enumLabels: { status: { pending: '待审核' } },
      labels: { approve: '审核', search: '查找' }, operations: { approve },
    } as const
    expect(compilePageLayout(bound).body).toHaveProperty('columns.length', 2)
    const enabled = { ...bound, actions: [{ operation: 'approve' }] } as const satisfies PageLayoutConfig
    expect(compilePageLayout(enabled).body).toMatchObject({
      filter: { actions: [{ label: '查找' }], body: [{ options: [{ label: '待审核', value: 'pending' }] }] },
      columns: [{ name: 'serial' }, { name: 'status' }, { type: 'operation', buttons: [{
        visibleOn: "status === 'pending' && canApprove", label: '审核',
        dialog: { body: { api: { method: 'patch', url: '/api/devices/${serial}/approve', data: { revision: '${revision}' } } } },
      }] }],
    })
    expect(() => compilePageLayout({ ...enabled, allowedPermissions: [] })).toThrow(/operations.approve.permission/)
    expect(() => compilePageLayout({ ...enabled, labels: {} })).toThrow(/labels.approve/)
    expect(() => compilePageLayout({ ...enabled, operations: { approve: { ...approve, operation: 'review' } } } as never))
      .toThrow(/operations.approve.operation/)
  })
})
