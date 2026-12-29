import type { SchemaObject } from '@maxid-open/vamis-core'
import { compileResourcePage, putDisplay, type ResourceApproveBinding } from '@maxid-open/vamis-pro'

export type OrderCenterLocale = 'zh-CN' | 'en-US'
export type OrderCenterRole = 'admin' | 'viewer'

export interface OrderCenterAppOptions {
  listUrl?: string
  /** 兼容旧调用；生成结果写入词包 key，不随 locale 重生成。 */
  locale?: OrderCenterLocale
  role?: OrderCenterRole
  perPage?: number
  /** 若提供，App 通过该菜单接口拉取按角色裁剪的 pages；不提供则使用本地静态 pages。 */
  menuUrl?: string
  /** 显式开启写审核（`Order.approve`）；默认 false 保持只读模板输出不变。 */
  enableApprove?: boolean
  /** 宿主批准的审核接口路径模板（`{id}` 占位，默认 `/api/orders/{id}/approve`）；开启 enableApprove 时经编译期白名单校验。 */
  approveUrl?: string
  /** 订单详情交互承载方式：'drawer' 抽屉（默认）或 'dialog' 弹框。 */
  detailPresentation?: 'dialog' | 'drawer'
}

export interface OrderCenterPageBuildOptions {
  enableApprove?: boolean
  approveUrl?: string
  /** 订单详情交互承载方式：'drawer' 抽屉（默认）或 'dialog' 弹框。 */
  detailPresentation?: 'dialog' | 'drawer'
}

export interface OrderCenterPageEntry {
  label: string
  url: string
  schema: SchemaObject
  visible?: boolean
  isDefaultPage?: boolean
}

function display(node: SchemaObject, field: string, key: string): SchemaObject {
  return putDisplay(node, field, key)
}

/** 宿主可复用的 Order.approve 绑定构造（纯对象，每次新建）。 */
export function orderCenterApproveBinding(_locale: OrderCenterLocale = 'zh-CN', approveUrl = '/api/orders/{id}/approve'): ResourceApproveBinding {
  return {
    method: 'post',
    url: approveUrl,
    pathParams: { id: 'id' },
    permission: 'order.approve',
    permissionFlag: 'canApproveOrder',
    when: { field: 'status', from: ['pending'] },
    versionField: 'version',
    reasonField: { name: 'reason', label: 'OrderCenter.approve.reason' },
    confirm: {
      title: 'OrderCenter.approve.title',
      confirmText: 'OrderCenter.approve.confirm',
      cancelText: 'OrderCenter.approve.cancel',
      notice: 'OrderCenter.approve.notice',
    },
  }
}

/**
 * 构造订单中心多页 Schema 页面列表（纯函数、可 JSON 序列化、每次返回全新对象）。
 * 复用现有 `app` / `page` / `crud` / `alert` 类型，不生成 `pro-*` 类型，不内嵌脚本或凭据。
 * 展示字段写入词包 key；菜单在语言间保持同一份 Schema。
 */
export function buildOrderCenterPages(
  _locale: OrderCenterLocale = 'zh-CN',
  role: OrderCenterRole = 'viewer',
  listUrl = '/api/orders',
  perPage = 2,
  options?: OrderCenterPageBuildOptions,
): OrderCenterPageEntry[] {
  const enableApprove = options?.enableApprove === true
  const detailPresentation = options?.detailPresentation ?? 'drawer'

  const orderPage = compileResourcePage(
    enableApprove
      ? {
          pattern: 'resource-management',
          version: 1,
          resource: 'Order',
          list: { columns: ['orderNo', 'amount', 'status', 'customer'], filters: ['orderNo', 'status'] },
          detail: { presentation: detailPresentation, source: 'currentRow' },
          actions: [{ operation: 'approve', placement: 'row' }],
        }
      : {
          pattern: 'resource-management',
          version: 1,
          resource: 'Order',
          list: { columns: ['orderNo', 'amount', 'status', 'customer'], filters: ['orderNo'] },
          detail: { presentation: detailPresentation, source: 'currentRow' },
        },
    {
      resource: 'Order',
      title: 'OrderCenter.orders.title',
      ...(enableApprove ? { primaryKey: 'id', enums: { status: ['pending', 'approved'] } } : {}),
      ...(enableApprove
        ? {
            enumLabels: {
              status: {
                pending: 'OrderCenter.enum.status.pending',
                approved: 'OrderCenter.enum.status.approved',
              },
            },
            allowedPermissions: ['order.approve'],
          }
        : {}),
      fields: {
        orderNo: 'OrderCenter.fields.orderNo',
        amount: 'OrderCenter.fields.amount',
        status: 'OrderCenter.fields.status',
        customer: 'OrderCenter.fields.customer',
      },
      operations: enableApprove
        ? {
            list: { method: 'get', url: listUrl },
            approve: orderCenterApproveBinding('zh-CN', options?.approveUrl || '/api/orders/{id}/approve'),
          }
        : { list: { method: 'get', url: listUrl } },
      labels: enableApprove
        ? {
            operation: 'OrderCenter.labels.operation',
            detail: 'OrderCenter.labels.detail',
            close: 'OrderCenter.labels.close',
            search: 'OrderCenter.labels.search',
            approve: 'OrderCenter.labels.approve',
          }
        : {
            operation: 'OrderCenter.labels.operation',
            detail: 'OrderCenter.labels.detail',
            close: 'OrderCenter.labels.close',
            search: 'OrderCenter.labels.search',
          },
    },
  ) as SchemaObject
  const body = orderPage.body as SchemaObject
  orderPage.body = { ...body, perPage, alwaysShowPagination: true }

  const dashboard = display({
    type: 'page',
    body: [
      display({
        type: 'panel',
        body: [display({
          type: 'tpl',
        }, 'tpl', 'OrderCenter.dashboard.welcome')],
      }, 'title', 'OrderCenter.dashboard.title'),
    ],
  }, 'title', 'OrderCenter.dashboard.title')

  const adminReport = display({
    type: 'page',
    body: [
      display({
        type: 'alert',
        level: 'warning',
        visibleOn: '!canViewAdminReport',
        className: 'vamis-order-center-forbidden',
      }, 'body', 'OrderCenter.report.forbidden'),
      {
        type: 'crud',
        api: { method: 'get', url: '/api/admin-report' },
        visibleOn: 'canViewAdminReport',
        columns: [
          display({ name: 'metric' }, 'label', 'OrderCenter.report.metric'),
          display({ name: 'value' }, 'label', 'OrderCenter.report.value'),
        ],
      },
    ],
  }, 'title', 'OrderCenter.report.title')

  return [
    {
      ...display({ url: '/dashboard', schema: dashboard }, 'label', 'OrderCenter.pages.dashboard'),
    } as OrderCenterPageEntry,
    {
      ...display({ url: '/orders', schema: orderPage }, 'label', 'OrderCenter.pages.orders'),
    } as OrderCenterPageEntry,
    {
      ...display({ url: '/admin-report', visible: role === 'admin', schema: adminReport }, 'label', 'OrderCenter.pages.adminReport'),
    } as OrderCenterPageEntry,
    {
      label: '404',
      url: '/404',
      isDefaultPage: true,
      visible: false,
      schema: {
        type: 'page',
        body: [display({ type: 'alert', level: 'info' }, 'body', 'OrderCenter.notFound')],
      },
    },
  ]
}

/** 生成完整 `app` Schema：复用现有 App 多页壳与 CRUD，不注册新渲染器。 */
export function createOrderCenterApp(options: OrderCenterAppOptions = {}): SchemaObject {
  const role: OrderCenterRole = options.role === 'admin' ? 'admin' : 'viewer'
  const pages = buildOrderCenterPages('zh-CN', role, options.listUrl || '/api/orders', options.perPage ?? 2, {
    enableApprove: options.enableApprove === true,
    ...(options.approveUrl ? { approveUrl: options.approveUrl } : {}),
    ...(options.detailPresentation ? { detailPresentation: options.detailPresentation } : {}),
  })
  return display({
    type: 'app',
    showBreadcrumb: true,
    ...(options.menuUrl ? { api: options.menuUrl } : {}),
    pages,
  }, 'brandName', 'OrderCenter.brand')
}
