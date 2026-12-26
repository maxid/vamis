import { createAdminApp } from '../../../../packages/vamis-pro/src/layouts/admin'
import { compileResourcePage, type ResourcePattern } from '../../../../packages/vamis-pro/src/patterns/resource-management'

const orders: ResourcePattern = {
  pattern: 'resource-management',
  version: 1,
  resource: 'Order',
  list: { columns: ['orderNo', 'amount', 'status'], filters: ['orderNo'] },
  detail: { presentation: 'drawer', source: 'currentRow' },
}

const messages = {
  'zh-CN': {
    brand: '订单中心', title: '订单管理',
    fields: { orderNo: '订单号', amount: '金额', status: '状态' },
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
  },
  'en-US': {
    brand: 'Order Center', title: 'Orders',
    fields: { orderNo: 'Order number', amount: 'Amount', status: 'Status' },
    labels: { operation: 'Actions', detail: 'Details', close: 'Close', search: 'Search' },
  },
}

export interface OrderAppOptions {
  listUrl: string
  locale?: keyof typeof messages
}

export function createOrderApp({ listUrl, locale = 'zh-CN' }: OrderAppOptions) {
  const { brand, title, fields, labels } = messages[locale]
  const schema = compileResourcePage(orders, {
    resource: 'Order', title, fields, labels,
    operations: { list: { method: 'get', url: listUrl } },
  })
  return createAdminApp(brand, [{ label: title, url: '/orders', schema }])
}
