import { createAdminApp, putDisplay } from '@maxid-open/vamis-pro'
import { compileResourcePage, type ResourcePattern } from '@maxid-open/vamis-pro'

const orders: ResourcePattern = {
  pattern: 'resource-management',
  version: 1,
  resource: 'Order',
  list: { columns: ['orderNo', 'amount', 'status'], filters: ['orderNo'] },
}

export interface OrderAppOptions {
  listUrl: string
  /** 兼容旧调用；生成结果写入词包 key，不随 locale 重生成。 */
  locale?: 'zh-CN' | 'en-US'
  /** 详情交互承载方式：'drawer' 抽屉（默认）或 'dialog' 弹框。 */
  detailPresentation?: 'dialog' | 'drawer'
}

export function createOrderApp({ listUrl, detailPresentation }: OrderAppOptions) {
  const schema = compileResourcePage({
    ...orders,
    detail: { presentation: detailPresentation ?? 'drawer', source: 'currentRow' },
  }, {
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
