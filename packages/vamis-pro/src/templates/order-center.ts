import type { SchemaObject } from '@maxid-open/vamis-core'
import { compileResourcePage } from '../patterns/resource-management'

export type OrderCenterLocale = 'zh-CN' | 'en-US'
export type OrderCenterRole = 'admin' | 'viewer'

export interface OrderCenterAppOptions {
  listUrl?: string
  locale?: OrderCenterLocale
  role?: OrderCenterRole
  perPage?: number
  /** 若提供，App 通过该菜单接口拉取按角色裁剪的 pages；不提供则使用本地静态 pages。 */
  menuUrl?: string
}

interface OrderCenterMessages {
  brand: string
  dashboard: string
  dashboardBody: string
  ordersTitle: string
  fields: Record<string, string>
  labels: { operation: string; detail: string; close: string; search: string }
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
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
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
    labels: { operation: 'Actions', detail: 'Details', close: 'Close', search: 'Search' },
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

/**
 * 构造订单中心多页 Schema 页面列表（纯函数、可 JSON 序列化、每次返回全新对象）。
 * 复用现有 `app` / `page` / `crud` / `alert` 类型，不生成 `pro-*` 类型，不内嵌脚本或凭据。
 */
export function buildOrderCenterPages(
  locale: OrderCenterLocale = 'zh-CN',
  role: OrderCenterRole = 'viewer',
  listUrl = '/api/orders',
  perPage = 2,
): OrderCenterPageEntry[] {
  const msg = MESSAGES[locale] || MESSAGES['zh-CN']
  const isEn = locale === 'en-US'

  const orderPage = compileResourcePage(
    {
      pattern: 'resource-management',
      version: 1,
      resource: 'Order',
      list: { columns: ['orderNo', 'amount', 'status', 'customer'], filters: ['orderNo'] },
      detail: { presentation: 'drawer', source: 'currentRow' },
    },
    {
      resource: 'Order',
      title: msg.ordersTitle,
      fields: msg.fields,
      operations: { list: { method: 'get', url: listUrl } },
      labels: msg.labels,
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
  const pages = buildOrderCenterPages(locale, role, options.listUrl || '/api/orders', options.perPage ?? 2)
  return {
    type: 'app',
    brandName: msg.brand,
    showBreadcrumb: true,
    ...(options.menuUrl ? { api: options.menuUrl } : {}),
    pages,
  } satisfies SchemaObject
}
