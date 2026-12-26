/**
 * Pro 全站示例外壳 Schema（§9.4.3 第 1 项：完整业务页面覆盖）。
 * 页面全部内嵌为普通 Schema，接口统一走文档站双通道 Mock `/api/pro-mock/`；纯函数组装、每次返回全新对象。
 */

import { buildOrderCenterPages } from '../examples/pro/order-center'
import { createExceptionPageTemplate, createProfilePageTemplate } from '../../../packages/vamis-pro/src/presets/profile-status'

export interface ProDemoShellOptions {
  brandName?: string
  role?: 'admin' | 'viewer'
}

export function buildProDemoShellSchema(options: ProDemoShellOptions = {}) {
  const role: 'admin' | 'viewer' = options.role === 'viewer' ? 'viewer' : 'admin'

  // 订单查询页：复用订单中心已验收的分页/筛选/详情抽屉/审核编译配置，接口指向 /api/pro-mock/
  const orderPages = buildOrderCenterPages('zh-CN', role, '/api/pro-mock/orders', 2, {
    enableApprove: true,
    approveUrl: '/api/pro-mock/orders/{id}/approve',
  })
  const compiledOrder = orderPages[1]!.schema
  const orderCrud = { ...(compiledOrder.body as Record<string, unknown>) }

  // Profile 页：复用通用 Profile 预置模板，接文档站 auth Mock
  const profilePage = createProfilePageTemplate({
    profile: {
      url: '/api/pro-mock/auth/profile',
      initUrl: '/api/pro-mock/auth/profile',
      labels: { title: '个人资料', submit: '保存' },
      fields: [
        { name: 'name', label: '姓名', inputType: 'input-text', required: true },
        { name: 'email', label: '邮箱', inputType: 'input-email' },
        { name: 'bio', label: '个人简介', inputType: 'textarea' },
      ],
    },
    password: {
      url: '/api/pro-mock/auth/password',
      labels: { title: '修改密码', submit: '确认修改' },
    },
  })

  const statusColumns = [
    { name: 'orderNo', label: '订单号' },
    { name: 'status', label: '状态' },
  ]

  return {
    type: 'app',
    brandName: options.brandName ?? 'Vamis Pro 全站示例',
    showBreadcrumb: true,
    pages: [
      {
        label: '工作台',
        url: '/dashboard',
        schema: {
          type: 'page',
          title: '工作台',
          className: 'pro-demo-page pro-demo-page-dashboard',
          body: [
            { type: 'alert', level: 'info', body: '本工作台所有数值均为文档站 Mock 演示数据，仅用于交互演示，不代表真实经营指标。' },
            {
              type: 'grid',
              columns: [
                { type: 'panel', title: '订单总量（演示数据）', body: [{ type: 'tpl', tpl: '<strong>6</strong> 笔（Mock 演示数据）' }] },
                { type: 'panel', title: '待审核订单（演示数据）', body: [{ type: 'tpl', tpl: '<strong>4</strong> 笔（Mock 演示数据）' }] },
                { type: 'panel', title: '演示成交额（演示数据）', body: [{ type: 'tpl', tpl: '<strong>14,990</strong>（Mock 演示数据）' }] },
              ],
            },
            {
              type: 'panel',
              title: '趋势占位（演示数据）',
              body: [
                { type: 'tpl', tpl: '趋势图占位区：近 7 日模拟走势 ▁▃▂▅▆▃▇（全部为演示数据）' },
              ],
            },
          ],
        },
      },
      {
        label: '订单查询',
        url: '/orders',
        schema: {
          type: 'page',
          title: '订单查询',
          className: 'pro-demo-page pro-demo-page-orders',
          body: [
            { type: 'tpl', tpl: '<p class="text-xs text-muted-foreground">订单数据来自文档站 Mock（演示数据），支持 orderNo/status 筛选、翻页、详情抽屉与审核写。</p>' },
            orderCrud,
          ],
        },
      },
      {
        label: '管理报表',
        url: '/reports',
        visible: role === 'admin',
        schema: {
          type: 'page',
          title: '管理报表',
          className: 'pro-demo-page pro-demo-page-reports',
          initApi: { method: 'get', url: '/api/pro-mock/auth/profile' },
          body: [
            {
              type: 'alert',
              level: 'warning',
              body: '403 无权访问管理报表（当前角色缺少 canViewAdminReport 权限投影，后端接口亦拒绝访问）',
              visibleOn: '!canViewAdminReport',
            },
            {
              type: 'crud',
              title: '管理指标（演示数据）',
              api: { method: 'get', url: '/api/pro-mock/admin-report' },
              visibleOn: 'canViewAdminReport',
              columns: [
                { name: 'metric', label: '指标' },
                { name: 'value', label: '数值（演示数据）' },
              ],
            },
          ],
        },
      },
      {
        label: '个人中心',
        url: '/profile',
        schema: {
          ...profilePage,
          className: `pro-demo-page pro-demo-page-profile ${String(profilePage.className || '')}`.trim(),
        },
      },
      {
        label: '状态演示',
        url: '/states',
        schema: {
          type: 'page',
          title: '加载 / 合法空 / 请求失败状态演示',
          className: 'pro-demo-page pro-demo-page-states',
          body: [
            { type: 'alert', level: 'info', body: '以下三个独立列表分别演示慢速加载、合法空数据与请求失败三种状态（均为文档站 Mock 演示数据）。' },
            {
              type: 'container',
              className: 'pro-demo-state-loading',
              body: [
                { type: 'tpl', tpl: '<h4>慢速加载（delayMs=1200）</h4>' },
                { type: 'crud', name: 'proDemoSlowCrud', perPage: 2, api: { method: 'get', url: '/api/pro-mock/orders', data: { delayMs: 1200 } }, columns: statusColumns },
              ],
            },
            {
              type: 'container',
              className: 'pro-demo-state-empty',
              body: [
                { type: 'tpl', tpl: '<h4>合法空数据</h4>' },
                { type: 'crud', name: 'proDemoEmptyCrud', perPage: 2, api: { method: 'get', url: '/api/pro-mock/orders', data: { mockScenario: 'empty' } }, columns: statusColumns },
              ],
            },
            {
              type: 'container',
              className: 'pro-demo-state-error',
              body: [
                { type: 'tpl', tpl: '<h4>请求失败（业务失败，非空数据）</h4>' },
                { type: 'crud', name: 'proDemoErrorCrud', perPage: 2, api: { method: 'get', url: '/api/pro-mock/orders', data: { mockScenario: 'businessError' } }, columns: statusColumns },
              ],
            },
          ],
        },
      },
      {
        label: '403 异常页',
        url: '/403',
        schema: createExceptionPageTemplate({
          kind: '403',
          homeUrl: '/pro/demo/dashboard',
          homeLabel: '返回工作台',
          showBack: false,
        }),
      },
      {
        label: '404 异常页',
        url: '/404',
        schema: createExceptionPageTemplate({
          kind: '404',
          homeUrl: '/pro/demo/dashboard',
          homeLabel: '返回工作台',
          showBack: false,
        }),
      },
      {
        label: '500 异常页',
        url: '/500',
        schema: createExceptionPageTemplate({
          kind: '500',
          homeUrl: '/pro/demo/dashboard',
          homeLabel: '返回工作台',
          showBack: false,
        }),
      },
    ],
  }
}
