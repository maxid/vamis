import { createAdminApp, putDisplay } from '@maxid-open/vamis-pro'
import { compileResourcePage, type ResourcePattern } from '@maxid-open/vamis-pro'

const orders: ResourcePattern = {
  pattern: 'resource-management',
  version: 1,
  resource: 'Order',
  list: { columns: ['orderNo', 'amount', 'status'], filters: ['orderNo'] },
  detail: { presentation: 'drawer', source: 'currentRow' },
}

export interface OrderAppOptions {
  listUrl: string
  /** 兼容旧调用；生成结果写入词包 key，不随 locale 重生成。 */
  locale?: 'zh-CN' | 'en-US'
}

export function createOrderApp({ listUrl }: OrderAppOptions) {
  const schema = compileResourcePage(orders, {
    resource: 'Order',
    title: 'Order.title',
    fields: {
      orderNo: 'Order.fields.orderNo',
      amount: 'Order.fields.amount',
      status: 'Order.fields.status',
    },
    labels: {
      operation: 'Order.labels.operation',
      detail: 'Order.labels.detail',
      close: 'Order.labels.close',
      search: 'Order.labels.search',
    },
    operations: { list: { method: 'get', url: listUrl } },
  })
  const app = createAdminApp('Order.brand', [{ label: 'Order.pages.orders', url: '/orders', schema }])
  putDisplay(app, 'brandName', 'Order.brand')
  putDisplay(app.pages[0] as { [key: string]: unknown }, 'label', 'Order.pages.orders')
  return app
}
