import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  ProCompileError,
  compileResourcePage,
  type ResourceApproveBinding,
  type ResourceBinding,
  type ResourcePattern,
} from '../src'
import { createOrderCenterMock } from '../test-fixtures/order-center-mock'
import { createOrderCenterApp } from '../test-fixtures/order-templates'

function makeApproveBinding(patch: Partial<ResourceApproveBinding> = {}): ResourceApproveBinding {
  return {
    method: 'post',
    url: '/api/orders/{id}/approve',
    pathParams: { id: 'id' },
    permission: 'order.approve',
    permissionFlag: 'canApproveOrder',
    when: { field: 'status', from: ['pending'] },
    versionField: 'version',
    reasonField: { name: 'reason', label: '审核原因' },
    confirm: {
      title: '订单审核',
      confirmText: '确认审核',
      cancelText: '取消',
      notice: '前端按钮仅按权限与状态投影展示，后端会重新校验权限与订单状态。',
    },
    ...patch,
  }
}

function makeOrderBinding(): ResourceBinding {
  return {
    resource: 'Order',
    title: '订单查询',
    primaryKey: 'id',
    fields: { orderNo: '订单号', amount: '金额', status: '状态', customer: '客户' },
    enums: { status: ['pending', 'approved'] },
    enumLabels: { status: { pending: '待审核', approved: '已通过' } },
    allowedPermissions: ['order.approve'],
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询', approve: '审核' },
    operations: {
      list: { method: 'get', url: '/api/orders' },
      approve: makeApproveBinding(),
    },
  }
}

function makePattern(patch: Partial<ResourcePattern> = {}): ResourcePattern {
  return {
    pattern: 'resource-management',
    version: 1,
    resource: 'Order',
    list: { columns: ['orderNo', 'amount', 'status', 'customer'], filters: ['orderNo', 'status'] },
    detail: { presentation: 'drawer', source: 'currentRow' },
    ...patch,
  }
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn()
    return undefined
  } catch (err) {
    expect(err).toBeInstanceOf(ProCompileError)
    return (err as ProCompileError).code
  }
}

describe('Pro S4 resource contract Order.approve compilation guardrails', () => {
  it('rejects unbound operations, missing permission/url/labels and pattern-level api overrides with stable ProCompileError', () => {
    const binding = makeOrderBinding()
    // 未在 binding 绑定 approve 时声明 approve：绝不静默忽略或生成假按钮
    const noApproveBinding = {
      ...binding,
      operations: { list: binding.operations.list },
    }
    expect(codeOf(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve' }] }), noApproveBinding)))
      .toBe('UNBOUND_OPERATION')

    expect(() => compileResourcePage(makePattern({ actions: [{ operation: 'delete' }] }), binding))
      .toThrow(expect.objectContaining({ code: 'UNBOUND_OPERATION', path: 'actions[0].operation' }))
    expect(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve', api: '/evil' } as never] }), binding))
      .toThrow(expect.objectContaining({ code: 'UNSUPPORTED_PATTERN', path: 'actions[0].api' }))
    expect(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve', placement: 'header' } as never] }), binding))
      .toThrow(expect.objectContaining({ code: 'UNSUPPORTED_PATTERN', path: 'actions[0].placement' }))

    for (const permission of ['', '   ', undefined]) {
      const b = { ...binding, operations: { ...binding.operations, approve: makeApproveBinding({ permission: permission as string }) } }
      expect(codeOf(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve' }] }), b)))
        .toBe('UNBOUND_OPERATION')
    }
    const notAllowed = { ...binding, allowedPermissions: ['order.view'] }
    expect(codeOf(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve' }] }), notAllowed)))
      .toBe('UNBOUND_OPERATION')

    const missingLabel = { ...binding, labels: { ...binding.labels, approve: undefined } }
    expect(codeOf(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve' }] }), missingLabel)))
      .toBe('UNBOUND_OPERATION')
  })

  it('rejects non-write methods, external/query/script urls, unbound path params and spoofable reason fields', () => {
    const base = makeOrderBinding()
    const invalidApprovals: ResourceApproveBinding[] = [
      makeApproveBinding({ method: 'get' as never }),
      makeApproveBinding({ url: 'https://evil.example.com/orders/{id}/approve' }),
      makeApproveBinding({ url: '//evil.example.com/orders/{id}/approve' }),
      makeApproveBinding({ url: '/api/orders/{id}/approve?force=1' }),
      makeApproveBinding({ url: '/api/orders/{id}/approve#frag' }),
      makeApproveBinding({ url: 'javascript:alert(1)' }),
      makeApproveBinding({ url: '/api/orders/${id}/approve' }),
      makeApproveBinding({ url: '/api/orders/${user}/approve' }),
      makeApproveBinding({ url: '/api/orders/{unknownField}/approve' }),
      makeApproveBinding({ pathParams: { id: 'missingRowField' } }),
      makeApproveBinding({ pathParams: { id: 'id', extra: 'id' } }),
      makeApproveBinding({ permissionFlag: 'bad-flag' }),
      makeApproveBinding({ when: { field: 'status', from: [] } }),
      makeApproveBinding({ when: { field: 'notAField', from: ['pending'] } }),
      makeApproveBinding({ reasonField: { name: 'status', label: '状态' } }),
      makeApproveBinding({ reasonField: { name: 'id', label: '主键' } }),
      makeApproveBinding({ reasonField: { name: 'orderNo', label: '单号' } }),
    ]
    for (const approve of invalidApprovals) {
      const b: ResourceBinding = { ...base, operations: { ...base.operations, approve } }
      expect(codeOf(() => compileResourcePage(makePattern({ actions: [{ operation: 'approve' }] }), b))).toBe('UNBOUND_OPERATION')
    }
    // 本刀不放宽版本号：version 2 仍拒绝
    expect(codeOf(() => compileResourcePage(makePattern({ version: 2 as never, actions: [{ operation: 'approve' }] }), base)))
      .toBe('UNSUPPORTED_PATTERN')
  })

  it('compiles status enum select filter (raw values, word-pack labels, no auto-first) and explicit approve dialog without quickEdit', () => {
    const pattern = makePattern({ actions: [{ operation: 'approve', placement: 'row' }] })
    const binding = makeOrderBinding()
    const page1 = compileResourcePage(pattern, binding) as any
    const page2 = compileResourcePage(pattern, binding) as any
    expect(JSON.parse(JSON.stringify(page1))).toEqual(page1)
    expect(page1).toEqual(page2)

    const crud = page1.body as any
    expect(crud.type).toBe('crud')
    expect(typeof crud.name).toBe('string')
    expect(crud.name.length).toBeGreaterThan(0)
    expect(crud.syncLocation).toBe(false)
    expect(crud.api).toEqual({ method: 'get', url: '/api/orders' })

    // status 筛选为 select，label 来自业务词包、value 为原值；不设置 selectFirst/value 默认值
    expect(crud.filter.body[0]).toMatchObject({ type: 'input-text', name: 'orderNo' })
    const statusFilter = crud.filter.body[1]
    expect(statusFilter.type).toBe('select')
    expect(statusFilter.name).toBe('status')
    expect(statusFilter.options).toEqual([
      { label: '待审核', value: 'pending' },
      { label: '已通过', value: 'approved' },
    ])
    expect(statusFilter.selectFirst).toBeFalsy()
    expect(statusFilter.value).toBeUndefined()

    // 普通列与 status 均不带 quickEdit；只有一个操作列，同时容纳详情与审核
    expect(crud.columns.every((c: any) => c.quickEdit === undefined || c.quickEdit === false)).toBe(true)
    const opColumns = crud.columns.filter((c: any) => c.type === 'operation')
    expect(opColumns).toHaveLength(1)
    const buttons = opColumns[0].buttons as any[]
    expect(buttons).toHaveLength(2)
    const approveBtn = buttons.find((b) => b.actionType === 'dialog')!
    expect(approveBtn.label).toBe('审核')
    expect(String(approveBtn.visibleOn)).toContain("status === 'pending'")
    expect(String(approveBtn.visibleOn)).toContain('canApproveOrder')
    expect(approveBtn.data).toMatchObject({ id: '${id}' })

    const dlg = approveBtn.dialog
    expect(dlg.title).toBe('订单审核')
    expect(dlg.body.type).toBe('form')
    expect(dlg.body.wrapWithPanel).toBe(false)
    expect(dlg.body.reload).toBeUndefined()
    expect(dlg.body.onEvent.submitSucc.actions).toEqual([{ actionType: 'reload', target: crud.name }])
    expect(dlg.body.api.method).toBe('post')
    expect(dlg.body.api.url).toBe('/api/orders/${id}/approve')
    // 写 body 只含声明可写白名单：version + reason；主键走路径参数，id/orderNo/status 不进 body
    expect(Object.keys(dlg.body.api.data).sort()).toEqual(['reason', 'version'])
    expect(dlg.body.api.data).toEqual({ version: '${version}', reason: '${reason}' })
    expect(dlg.body.data).toMatchObject({ id: '${id}', version: '${version}' })
    const formItems = dlg.body.body.filter((n: any) => n.type === 'input-text')
    expect(formItems).toHaveLength(1)
    expect(formItems[0]).toMatchObject({ name: 'reason', label: '审核原因' })
    // 确认弹层明确文案声明后端重新鉴权
    expect(JSON.stringify(dlg)).toContain('后端会重新校验')
    const dlgActions = dlg.actions as any[]
    expect(dlgActions.some((a) => a.actionType === 'cancel' && a.label === '取消')).toBe(true)
    expect(dlgActions.some((a) => a.actionType === 'confirm' && a.label === '确认审核')).toBe(true)

    // 深拷贝独立：修改第一份的 options / dialog 不影响第二次生成
    statusFilter.options[0].label = 'MUTATED'
    approveBtn.dialog.title = 'MUTATED'
    expect(compileResourcePage(pattern, binding)).toEqual(page2)

    // 未声明 actions 的只读 v1 输出不含审核按钮，也不生成操作列（无 detail 时）
    const readOnly = compileResourcePage(makePattern({ list: { columns: ['orderNo'], filters: ['orderNo'] }, detail: undefined }), binding) as any
    expect(JSON.stringify(readOnly)).not.toContain('actionType')
    expect(readOnly.body.columns.some((c: any) => c.type === 'operation')).toBe(false)
  })

  it('supports custom path param binding and localized enum labels without changing raw enum values', () => {
    const b = makeOrderBinding()
    b.labels.approve = 'Approve'
    b.enumLabels = { status: { pending: 'Pending review', approved: 'Approved' } }
    b.operations.approve = makeApproveBinding({
      url: '/api/orders/{orderId}/review',
      pathParams: { orderId: 'id' },
      reasonField: undefined,
      confirm: {
        title: 'Approve order',
        confirmText: 'Confirm approval',
        cancelText: 'Cancel',
        notice: 'The backend re-verifies order.approve permission and status.',
      },
    })
    const page = compileResourcePage(makePattern({ actions: [{ operation: 'approve' }] }), b) as any
    const crud = page.body
    expect(crud.filter.body[1].options).toEqual([
      { label: 'Pending review', value: 'pending' },
      { label: 'Approved', value: 'approved' },
    ])
    const approveBtn = crud.columns.find((c: any) => c.type === 'operation').buttons[0]
    expect(approveBtn.dialog.body.api.url).toBe('/api/orders/${id}/review')
    expect(approveBtn.dialog.body.api.data).toEqual({ version: '${version}' })
  })

  it('keeps default createOrderCenterApp read-only output unchanged and only enables approve when enableApprove is true', () => {
    const def = createOrderCenterApp({ listUrl: '/api/orders', locale: 'zh-CN', role: 'admin', perPage: 2 }) as any
    const defCrud = def.pages.find((p: any) => p.url === '/orders').schema.body
    expect(defCrud.name).toBeUndefined()
    expect(defCrud.filter.body).toHaveLength(1)
    expect(JSON.stringify(defCrud)).not.toContain('approve')

    const w = createOrderCenterApp({ listUrl: '/api/orders', locale: 'zh-CN', role: 'admin', perPage: 2, enableApprove: true } as any) as any
    const wCrud = w.pages.find((p: any) => p.url === '/orders').schema.body
    expect(wCrud.filter.body[1].type).toBe('select')
    expect(JSON.stringify(wCrud)).toContain('/api/orders/${id}/approve')

    // 非法 approveUrl 依然被编译期拒绝
    expect(() => createOrderCenterApp({ enableApprove: true, approveUrl: 'https://evil.test/x' } as any)).toThrow(/UNBOUND_OPERATION/)

    // S4 可复现静态导出夹具：供脱离生成包运行端（仅 VamisRoot / vamis.embed）直接加载重挂
    const writeFixture = JSON.parse(readFileSync(
      fileURLToPath(new URL('../test-fixtures/order-center-write-export.zh-CN.json', import.meta.url)),
      'utf8',
    ))
    expect(writeFixture).toEqual(createOrderCenterApp({
      listUrl: '/api/orders', locale: 'zh-CN', role: 'admin', perPage: 2, enableApprove: true,
    }))
    expect(JSON.parse(JSON.stringify(writeFixture))).toEqual(writeFixture)
  })
})

describe('Pro S4 order center isolated mock write gateway', () => {
  it('binds only POST /api/orders/{id}/approve, isolates instances, and re-authorizes role and state transitions server-side', () => {
    const mock = createOrderCenterMock({ enableApprove: true } as any)
    const otherMock = createOrderCenterMock({ enableApprove: true } as any)

    // 只开放这一个写端点：列表写、其它方法写审核、未绑定路径写一律拒绝
    expect(mock.handle({ method: 'POST', url: '/api/orders', role: 'admin', body: {} } as any).httpStatus).toBe(405)
    expect(mock.handle({ method: 'PUT', url: '/api/orders/2/approve', role: 'admin', body: {} } as any).httpStatus).toBe(405)
    expect(mock.handle({ method: 'POST', url: '/api/orders/2/reject', role: 'admin', body: {} } as any).httpStatus).toBe(404)
    expect(mock.handle({ method: 'POST', url: '/api/orders/999/approve', role: 'admin', body: {} } as any).httpStatus).toBe(404)

    // viewer 无 order.approve 权限：后端强制 403，即使前端伪造按钮也不放行
    const denied = mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'viewer', body: { version: 1 } } as any)
    expect(denied.httpStatus).toBe(403)

    // admin 审核 id=3 成功：只改 id=3，id=2 不变；另一 Mock 实例完全不受影响
    const ok = mock.handle({ method: 'POST', url: '/api/orders/3/approve', role: 'admin', body: { version: 1, reason: 'ok' } } as any)
    expect(ok.httpStatus).toBe(200)
    const okBody = JSON.parse(ok.bodyText)
    expect(okBody.status).toBe(0)
    expect(okBody.msg).toBeTruthy()

    const rows = (mock as any).getOrderFixtures()
    const r2 = rows.find((r: any) => r.id === 2)!
    const r3 = rows.find((r: any) => r.id === 3)!
    expect(r3.status).toBe('approved')
    expect(r3.version).toBeGreaterThan(1)
    expect(r2.status).toBe('pending')
    expect(r2.version).toBe(1)

    const otherRows = (otherMock as any).getOrderFixtures()
    expect(otherRows.find((r: any) => r.id === 3)!.status).toBe('pending')

    // 非 pending 状态重复审批不幂等假成功，也不重复推进版本
    const again = mock.handle({ method: 'POST', url: '/api/orders/3/approve', role: 'admin', body: { version: r3.version } } as any)
    expect(JSON.parse(again.bodyText).status).not.toBe(0)
    expect((mock as any).getOrderFixtures().find((r: any) => r.id === 3)!.version).toBe(r3.version)

    // 菜单在 enableApprove=true 时投影写入口，viewer 菜单与 admin 菜单均保留路由且权限由后端兜底
    const menu = JSON.parse(mock.handle({ method: 'GET', url: '/api/order-center/menu', role: 'viewer' }).bodyText)
    expect(menu.data.pages.some((p: any) => p.url === '/orders' && JSON.stringify(p).includes('/approve'))).toBe(true)
  })

  it('rejects stale version writes with concurrency conflict and never overwrites external modifications', () => {
    const mock = createOrderCenterMock({ enableApprove: true } as any)
    ;(mock as any).mutateOrderExternally(2, { amount: 77777 })
    const conflict = mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'admin', body: { version: 1, reason: '旧版本提交' } } as any)
    expect(conflict.httpStatus).toBe(200)
    const body = JSON.parse(conflict.bodyText)
    expect(body.status).not.toBe(0)
    expect(body.status).not.toBe(200)
    expect(String(body.msg)).toContain('重新加载')

    const row = (mock as any).getOrderFixtures().find((r: any) => r.id === 2)!
    expect(row.amount).toBe(77777)
    expect(row.status).toBe('pending')
    expect(row.version).toBeGreaterThan(1)

    // 携带最新 version 重试可通过版本检查
    const retry = mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'admin', body: { version: row.version, reason: '新版本提交' } } as any)
    expect(JSON.parse(retry.bodyText).status).toBe(0)
  })

  it('supports write-specific error/timeout/network scenarios and records only whitelisted sanitized request snapshots', () => {
    const mock = createOrderCenterMock({ locale: 'zh-CN', enableApprove: true } as any)

    mock.setScenario('writeFail500' as any)
    const e500 = mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'admin', body: { version: 1, reason: 'x' } } as any)
    expect(e500.httpStatus).toBe(500)
    expect(e500.contentType).toContain('html')
    expect((mock as any).getOrderFixtures().find((r: any) => r.id === 2)!.status).toBe('pending')

    mock.setScenario('writeBusinessError' as any)
    const biz = JSON.parse(mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'admin', body: { version: 1, reason: 'y' } } as any).bodyText)
    expect(biz.status).not.toBe(0)
    expect(biz.msg).toBeTruthy()

    mock.setScenario('writeConflict' as any)
    const cf = JSON.parse(mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'admin', body: { version: 1 } } as any).bodyText)
    expect(cf.status).not.toBe(0)
    expect(String(cf.msg)).toContain('重新加载')

    // writeNetworkError：服务端已受理写入（结果未知）但响应通道断开，返回 httpStatus 0 由宿主 transport 抛网络异常
    mock.setScenario('writeNetworkError' as any)
    const net = mock.handle({ method: 'POST', url: '/api/orders/2/approve', role: 'admin', body: { version: 1, reason: 'net' } } as any)
    expect(net.httpStatus).toBe(0)
    expect((mock as any).getOrderFixtures().find((r: any) => r.id === 2)!.status).toBe('approved')

    // delayFor 为纯读接口，不执行写入副作用
    mock.setScenario('normal' as any)
    ;(mock as any).setDelay(300, '/api/orders/4/approve')
    expect((mock as any).delayFor('/api/orders/4/approve')).toBe(300)
    expect((mock as any).delayFor('/api/orders?page=1')).toBe(0)
    expect((mock as any).getOrderFixtures().find((r: any) => r.id === 4)!.status).toBe('pending')

    // 请求记录：非 GET 记录脱敏后的 body，绝不记录 token/凭据与 URL 非白名单参数
    mock.handle({
      method: 'POST',
      url: '/api/orders/4/approve?token=SECRET_Q&lang=en',
      role: 'admin',
      body: { version: 1, reason: 'ok', token: 'SECRET_BODY_TOKEN', password: 'SECRET_PWD' },
    } as any)
    const snap = mock.snapshotRequests()
    const last = snap[snap.length - 1] as any
    expect(last.method).toBe('POST')
    expect(last.path).toBe('/api/orders/4/approve')
    expect(last.query).toEqual({})
    expect(last.body).toMatchObject({ version: 1, reason: 'ok' })
    expect(JSON.stringify(snap)).not.toContain('SECRET_')
  })
})
