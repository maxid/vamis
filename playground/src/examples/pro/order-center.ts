import type { SchemaObject } from '@maxid-open/vamis-core'
import { compileResourcePage, type ResourceApproveBinding } from '../../../../packages/vamis-pro/src/patterns/resource-management'

export type OrderCenterLocale = 'zh-CN' | 'en-US'
export type OrderCenterRole = 'admin' | 'viewer'

export interface OrderCenterAppOptions {
  listUrl?: string
  locale?: OrderCenterLocale
  role?: OrderCenterRole
  perPage?: number
  /** 若提供，App 通过该菜单接口拉取按角色裁剪的 pages；不提供则使用本地静态 pages。 */
  menuUrl?: string
  /** 显式开启写审核（`Order.approve`）；默认 false 保持只读模板输出不变。 */
  enableApprove?: boolean
  /** 宿主批准的审核接口路径模板（`{id}` 占位，默认 `/api/orders/{id}/approve`）；开启 enableApprove 时经编译期白名单校验。 */
  approveUrl?: string
}

export interface OrderCenterPageBuildOptions {
  enableApprove?: boolean
  approveUrl?: string
}

interface OrderCenterMessages {
  brand: string
  dashboard: string
  dashboardBody: string
  ordersTitle: string
  fields: Record<string, string>
  labels: { operation: string; detail: string; close: string; search: string; approve?: string }
  statusEnums: { pending: string; approved: string }
  approveTitle: string
  approveConfirm: string
  approveCancel: string
  approveReason: string
  approveNotice: string
  adminReport: string
  adminMetric: string
  adminValue: string
  forbidden: string
  notFound: string
}

const MESSAGES: Record<OrderCenterLocale, OrderCenterMessages> = {
  'zh-CN': {
    brand: 'Vamis 订单中心',
    dashboard: '工作台',
    dashboardBody: '欢迎使用 Vamis 订单中心演示工作台。本环境使用隔离模拟数据，左侧菜单进入「订单查询」查看两页以上订单并打开详情。',
    ordersTitle: '订单查询',
    fields: { orderNo: '订单号', amount: '金额', status: '状态', customer: '客户' },
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询', approve: '审核' },
    statusEnums: { pending: '待审核', approved: '已通过' },
    approveTitle: '订单审核',
    approveConfirm: '确认审核',
    approveCancel: '取消',
    approveReason: '审核原因',
    approveNotice: '前端按钮仅按权限与状态投影展示，后端会重新校验 order.approve 权限与订单状态。',
    adminReport: '管理报表',
    adminMetric: '机密指标',
    adminValue: '数值',
    forbidden: '403 无权访问管理报表',
    notFound: '404 页面不存在',
  },
  'en-US': {
    brand: 'Vamis Order Center',
    dashboard: 'Dashboard',
    dashboardBody: 'Welcome to the Vamis Order Center workspace. Isolated mock data is used; open Orders from the sidebar to browse multiple pages and view order details.',
    ordersTitle: 'Orders',
    fields: { orderNo: 'Order number', amount: 'Amount', status: 'Status', customer: 'Customer' },
    labels: { operation: 'Actions', detail: 'Details', close: 'Close', search: 'Search', approve: 'Approve' },
    statusEnums: { pending: 'Pending review', approved: 'Approved' },
    approveTitle: 'Approve order',
    approveConfirm: 'Confirm approval',
    approveCancel: 'Cancel',
    approveReason: 'Approval reason',
    approveNotice: 'Frontend buttons only project permission and status visibility; the backend will re-verify order.approve permission and order status.',
    adminReport: 'Admin report',
    adminMetric: 'Secret metric',
    adminValue: 'Value',
    forbidden: '403 无权访问管理报表 (Access denied)',
    notFound: '404 页面不存在 (Page not found)',
  },
}

export interface OrderCenterPageEntry {
  label: string
  url: string
  schema: SchemaObject
  visible?: boolean
  isDefaultPage?: boolean
}

/** 宿主可复用的 Order.approve 绑定构造（纯对象，每次新建）。 */
export function orderCenterApproveBinding(locale: OrderCenterLocale = 'zh-CN', approveUrl = '/api/orders/{id}/approve'): ResourceApproveBinding {
  const msg = MESSAGES[locale] || MESSAGES['zh-CN']
  return {
    method: 'post',
    url: approveUrl,
    pathParams: { id: 'id' },
    permission: 'order.approve',
    permissionFlag: 'canApproveOrder',
    when: { field: 'status', from: ['pending'] },
    versionField: 'version',
    reasonField: { name: 'reason', label: msg.approveReason },
    confirm: {
      title: msg.approveTitle,
      confirmText: msg.approveConfirm,
      cancelText: msg.approveCancel,
      notice: msg.approveNotice,
    },
  }
}

/**
 * 构造订单中心多页 Schema 页面列表（纯函数、可 JSON 序列化、每次返回全新对象）。
 * 复用现有 `app` / `page` / `crud` / `alert` 类型，不生成 `pro-*` 类型，不内嵌脚本或凭据。
 */
export function buildOrderCenterPages(
  locale: OrderCenterLocale = 'zh-CN',
  role: OrderCenterRole = 'viewer',
  listUrl = '/api/orders',
  perPage = 2,
  options?: OrderCenterPageBuildOptions,
): OrderCenterPageEntry[] {
  const msg = MESSAGES[locale] || MESSAGES['zh-CN']
  const enableApprove = options?.enableApprove === true

  const orderPage = compileResourcePage(
    enableApprove
      ? {
          pattern: 'resource-management',
          version: 1,
          resource: 'Order',
          list: { columns: ['orderNo', 'amount', 'status', 'customer'], filters: ['orderNo', 'status'] },
          detail: { presentation: 'drawer', source: 'currentRow' },
          actions: [{ operation: 'approve', placement: 'row' }],
        }
      : {
          pattern: 'resource-management',
          version: 1,
          resource: 'Order',
          list: { columns: ['orderNo', 'amount', 'status', 'customer'], filters: ['orderNo'] },
          detail: { presentation: 'drawer', source: 'currentRow' },
        },
    {
      resource: 'Order',
      title: msg.ordersTitle,
      ...(enableApprove ? { primaryKey: 'id', enums: { status: ['pending', 'approved'] } } : {}),
      ...(enableApprove
        ? { enumLabels: { status: { pending: msg.statusEnums.pending, approved: msg.statusEnums.approved } }, allowedPermissions: ['order.approve'] }
        : {}),
      fields: msg.fields,
      operations: enableApprove
        ? {
            list: { method: 'get', url: listUrl },
            approve: orderCenterApproveBinding(locale, options?.approveUrl || '/api/orders/{id}/approve'),
          }
        : { list: { method: 'get', url: listUrl } },
      labels: enableApprove ? msg.labels : { operation: msg.labels.operation, detail: msg.labels.detail, close: msg.labels.close, search: msg.labels.search },
    },
  ) as SchemaObject
  const body = orderPage.body as SchemaObject
  orderPage.body = { ...body, perPage, alwaysShowPagination: true }

  return [
    {
      label: msg.dashboard,
      url: '/dashboard',
      schema: {
        type: 'page',
        title: msg.dashboard,
        body: [
          {
            type: 'panel',
            title: msg.dashboard,
            body: [{ type: 'tpl', tpl: msg.dashboardBody }],
          },
        ],
      },
    },
    {
      label: msg.ordersTitle,
      url: '/orders',
      schema: orderPage,
    },
    {
      label: msg.adminReport,
      url: '/admin-report',
      visible: role === 'admin',
      schema: {
        type: 'page',
        title: msg.adminReport,
        body: [
          {
            type: 'alert',
            level: 'warning',
            body: msg.forbidden,
            visibleOn: '!canViewAdminReport',
            className: 'vamis-order-center-forbidden',
          },
          {
            type: 'crud',
            api: { method: 'get', url: '/api/admin-report' },
            visibleOn: 'canViewAdminReport',
            columns: [
              { name: 'metric', label: msg.adminMetric },
              { name: 'value', label: msg.adminValue },
            ],
          },
        ],
      },
    },
    {
      label: '404',
      url: '/404',
      isDefaultPage: true,
      visible: false,
      schema: {
        type: 'page',
        body: [{ type: 'alert', level: 'info', body: msg.notFound }],
      },
    },
  ]
}

/** 生成完整 `app` Schema：复用现有 App 多页壳与 CRUD，不注册新渲染器。 */
export function createOrderCenterApp(options: OrderCenterAppOptions = {}): SchemaObject {
  const locale: OrderCenterLocale = options.locale === 'en-US' ? 'en-US' : 'zh-CN'
  const role: OrderCenterRole = options.role === 'admin' ? 'admin' : 'viewer'
  const msg = MESSAGES[locale]
  const pages = buildOrderCenterPages(locale, role, options.listUrl || '/api/orders', options.perPage ?? 2, {
    enableApprove: options.enableApprove === true,
    ...(options.approveUrl ? { approveUrl: options.approveUrl } : {}),
  })
  return {
    type: 'app',
    brandName: msg.brand,
    showBreadcrumb: true,
    ...(options.menuUrl ? { api: options.menuUrl } : {}),
    pages,
  } satisfies SchemaObject
}
