/** `/pro` 宣传页快速接入代码片段（与下方可执行工厂函数同源，测试实调 + typecheck 保证真实 API 字段）。 */

import { createProtocolFetcher } from '@maxid-open/vamis-core'
import type { SchemaObject } from '@maxid-open/vamis-core'

export const PROTOCOL_FETCHER_SNIPPET = `import { createProtocolFetcher } from '@maxid-open/vamis-core'

let accessToken = 'replace-with-host-token'

export const fetcher = createProtocolFetcher({
  defaultService: {
    format: 'code-msg-data',
    codeField: 'code',
    successCode: 0,
    msgField: 'msg',
    dataField: 'data',
  },
  headers: () => ({ Authorization: 'Bearer ' + accessToken }),
  refreshSession: async () => {
    // 由宿主调用自己的刷新接口并更新 accessToken；返回 true 表示续期成功
    accessToken = await refreshAccessTokenFromHost()
    return Boolean(accessToken)
  },
  messages: {
    unauthorized: '登录状态已失效，请重新登录',
    timeout: '请求超时，请稍后重试',
  },
})`

export const APP_SCHEMA_API_SNIPPET = `{
  type: 'app',
  brandName: '企业控制台',
  pages: [
    {
      label: '订单中心',
      url: '/orders',
      schemaApi: { method: 'get', url: '/api/schema/orders' },
    },
  ],
}`

/** 与 PROTOCOL_FETCHER_SNIPPET 同构的可执行构造函数（refresh 回调与 token 读取由宿主注入）。 */
export function createQuickstartFetcher(options: {
  getToken: () => string
  refreshAccessTokenFromHost: () => Promise<string>
}) {
  return createProtocolFetcher({
    defaultService: {
      format: 'code-msg-data',
      codeField: 'code',
      successCode: 0,
      msgField: 'msg',
      dataField: 'data',
    },
    headers: () => ({ Authorization: 'Bearer ' + options.getToken() }),
    refreshSession: async () => {
      const next = await options.refreshAccessTokenFromHost()
      return Boolean(next)
    },
    messages: {
      unauthorized: '登录状态已失效，请重新登录',
      timeout: '请求超时，请稍后重试',
    },
  })
}

/** 与 APP_SCHEMA_API_SNIPPET 同构的 App Schema 工厂（schemaApi 接口由宿主后端提供页面 Schema JSON）。 */
export function buildQuickstartAppSchema(): SchemaObject {
  return {
    type: 'app',
    brandName: '企业控制台',
    pages: [
      {
        label: '订单中心',
        url: '/orders',
        schemaApi: { method: 'get', url: '/api/schema/orders' },
      },
    ],
  }
}
