/**
 * Pro 全站示例外壳 Schema（企业后台完整形态 + bare 无壳登录页）。
 * 页面全部为内嵌 Schema，接口走文档站双通道 Mock `/api/pro-mock/`；纯函数组装、每次返回全新对象。
 */

import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildOrderCenterPages } from '../examples/pro/order-center'
import { createAdminApp, type AdminRoute, type AdminStyleConfig, type PageLayoutConfig } from '@maxid-open/vamis-pro'
import { buildDemoLoginPages } from './login-pages'

export interface ProDemoShellOptions {
  style?: AdminStyleConfig
  brandName?: string
  role?: 'admin' | 'viewer'
  userName?: string
}

/** 内联 SVG 品牌 LOGO（data URI 含 '/' 通过 App logoSrc 检查，零外部网络请求）。 */
export const PRO_DEMO_LOGO_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="2" y="2" width="44" height="44" rx="10" fill="#2563eb"/><path d="M12 14l10 20 4-8 4 8 10-20h-6l-4.5 10L25 14h-4l-4.5 10L12 14z" fill="#ffffff"/></svg>',
  )

const ICON_SVG = {
  dashboard: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  orders: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/></svg>',
  report: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  states: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/></svg>',
  warn: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3L2 20h20L12 3z"/><path d="M12 9v5M12 17h.01"/></svg>',
}

export function buildProDemoShellSchema(options: ProDemoShellOptions = {}) {
  const role: 'admin' | 'viewer' = options.role === 'viewer' ? 'viewer' : 'admin'
  const brandName = options.brandName ?? 'Vamis Pro 企业控制台'

  const orderPages = buildOrderCenterPages('zh-CN', role, '/api/pro-mock/orders', 2, {
    enableApprove: true,
    approveUrl: '/api/pro-mock/orders/{id}/approve',
  })
  const orderCrud = { ...((orderPages[1]!.schema as SchemaObject).body as Record<string, unknown>) }

  const profilePage = {
    layout: 'profile' as const,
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
  } satisfies PageLayoutConfig

  const statusColumns = [
    { name: 'orderNo', label: '订单号' },
    { name: 'status', label: '状态' },
  ]

  const pages: AdminRoute[] = [
    {
      label: '工作台',
      url: '/dashboard',
      icon: ICON_SVG.dashboard,
      schema: {
        type: 'page',
        title: '经营概览',
        subTitle: '近 7 日 · 演示数据',
        toolbar: { type: 'button', label: '查看订单', level: 'primary', actionType: 'url', url: '/pro/demo/orders' },
        className: 'pro-demo-page pro-demo-page-dashboard',
        body: [
          {
            type: 'container', bodyClassName: 'pro-metrics',
            body: [
              ['订单金额', '¥14,920', '全部渠道', [7, 14, 9, 21, 16, 23, 28]],
              ['订单总量', '6', '笔', [1, 2, 2, 4, 4, 5, 6]],
              ['待审核', '4', '笔', [1, 1, 2, 2, 4, 3, 4]],
              ['已审核', '2', '笔', [0, 1, 1, 1, 1, 2, 2]],
            ].map(([label, value, unit, trend]) => ({
              type: 'container', bodyClassName: 'pro-stat',
              body: [
                { type: 'tpl', tpl: `<span>${label}</span><strong>${value}</strong><small>${unit}</small>` },
                { type: 'sparkline', width: 84, height: 34, value: trend },
              ],
            })),
          },
          {
            type: 'container', bodyClassName: 'pro-analysis',
            body: [
              {
                type: 'container', bodyClassName: 'pro-block',
                body: [
                  { type: 'tpl', tpl: '<h3>订单金额趋势</h3><p>每日新增金额（元）</p>' },
                  { type: 'container', bodyClassName: 'pro-bars', body: [1200, 2350, 890, 0, 5600, 1780, 3100].map((amount, i) => ({
                    type: 'tpl', tpl: `<b>${amount}</b><i></i><span>周${'一二三四五六日'[i]}</span>`,
                    className: 'pro-bar', style: { '--bar-height': `${amount / 56}%` },
                  })) },
                ],
              },
              {
                type: 'container', bodyClassName: 'pro-block',
                body: [
                  { type: 'tpl', tpl: '<h3>客户订单排行</h3><p>按订单金额排序（元）</p>' },
                  ...['星河商贸', '青禾科技', '长风物流', '云杉贸易', '远山制造'].map((name, i) => ({
                    type: 'tpl', className: 'pro-rank',
                    tpl: `<b>${i + 1}</b><span>${name}</span><strong>${['5,600', '4,130', '3,100', '1,200', '890'][i]}</strong>`,
                  })),
                ],
              },
            ],
          },
        ],
      },
    },
    {
      label: '业务管理',
      children: [
        {
          label: '订单查询',
          url: '/orders',
          icon: ICON_SVG.orders,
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
          icon: ICON_SVG.report,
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
          label: '系统配置',
          url: '/settings',
          icon: ICON_SVG.settings,
          schema: {
            type: 'page',
            title: '系统配置',
            className: 'pro-demo-page pro-demo-page-settings',
            body: [
              {
                type: 'form',
                wrapWithPanel: false,
                data: { platformName: 'Vamis Pro 企业控制台', platformNameEn: 'Vamis Pro Console', copyright: 'Vamis Demo © 2026' },
                api: { method: 'post', url: '/api/pro-mock/auth/profile' },
                body: [
                  { type: 'input-text', name: 'platformName', label: '平台中文名称' },
                  { type: 'input-text', name: 'platformNameEn', label: '平台英文名称' },
                  { type: 'input-text', name: 'copyright', label: '版权信息' },
                  { type: 'submit', label: '保存配置', level: 'primary' },
                ],
              },
              {
                type: 'panel',
                title: '长英文与接口路径自适应预览',
                body: [
                  {
                    type: 'container',
                    className: 'pro-demo-long-en break-all max-w-full min-w-0 text-xs text-muted-foreground',
                    body: [
                      { type: 'tpl', tpl: 'RequestEndpoint: https://your-tenant-gateway.example.org/api/pro-mock/orders?orderNo=V-2026-000001&status=pending&page=1 — SuperLongEnglishIdentifierForResponsiveWrapVerificationABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' },
                    ],
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      label: '个人与演示',
      children: [
        {
          label: '个人中心',
          url: '/profile',
          icon: ICON_SVG.user,
          schema: {
            ...profilePage,
            className: 'pro-demo-page pro-demo-page-profile',
          },
        },
        {
          label: '状态演示',
          url: '/states',
          icon: ICON_SVG.states,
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
          icon: ICON_SVG.warn,
          schema: {
            layout: 'exception',
            kind: '403',
            homeUrl: '/pro/demo/dashboard',
            homeLabel: '返回工作台',
            showBack: false,
          },
        },
        {
          label: '404 异常页',
          url: '/404',
          icon: ICON_SVG.warn,
          isDefaultPage: true,
          schema: {
            layout: 'exception',
            kind: '404',
            homeUrl: '/pro/demo/dashboard',
            homeLabel: '返回工作台',
            showBack: false,
          },
        },
        {
          label: '500 异常页',
          url: '/500',
          icon: ICON_SVG.warn,
          schema: {
            layout: 'exception',
            kind: '500',
            homeUrl: '/pro/demo/dashboard',
            homeLabel: '返回工作台',
            showBack: false,
          },
        },
      ],
    },
    ...buildDemoLoginPages(PRO_DEMO_LOGO_URI, brandName),
  ]

  const userLabel = options.userName || (role === 'admin' ? '系统管理员' : '访客用户')
  const header: SchemaObject[] = [
    {
      type: 'container',
      bodyClassName: 'pro-header-actions',
      body: [
        { type: 'button', label: '样式设计', level: 'link', actionType: 'invoke', handler: 'proDemoStyle' },
        {
          type: 'button',
          className: 'pro-announcement',
          level: 'link',
          label: '公告',
          actionType: 'dialog',
          dialog: {
            title: '平台公告',
            body: [
              { type: 'tpl', tpl: '<p>• 全站示例已接入文档站双通道 Mock。</p><p>• 点击右上角用户菜单可退出登录或进入用户中心。</p>' },
            ],
          },
        },
        {
          type: 'dropdown-button',
          label: userLabel,
          align: 'right',
          level: 'link',
          buttons: [
            { type: 'button', label: '用户中心', actionType: 'url', url: '/pro/demo/profile' },
            { type: 'button', label: '系统配置', actionType: 'url', url: '/pro/demo/settings' },
            { type: 'button', label: '演示控制', actionType: 'invoke', handler: 'proDemoControl' },
            { type: 'button', label: '返回 Pro 指南', actionType: 'invoke', handler: 'proDemoGuide' },
            { type: 'button', label: '清理演示缓存', actionType: 'invoke', handler: 'proDemoClearCache' },
            { type: 'button', label: '退出登录', actionType: 'invoke', handler: 'proDemoLogout', level: 'danger' },
          ],
        },
      ],
    },
  ]

  return createAdminApp({
    ...options.style, logo: PRO_DEMO_LOGO_URI, brandName, header, pages,
  })
}
