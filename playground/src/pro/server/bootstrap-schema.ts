/**
 * 【后端模拟】Pro 全站示例业务 Schema 生成器（纯函数、零副作用、零 Vue / 前端模块依赖）。
 * 由 `src/pro/server/handler.ts` 的 `GET /api/pro-mock/bootstrap` 接口下发纯 JSON：
 * 菜单结构、业务页面、登录配置、首登改密页、顶栏与侧栏插槽都在服务端按角色/外观配置组装；
 * 前端只通过 `pro-admin` 的 `schemaUrl` 拉取并用 `hooks.transformSchema` 叠加本地样式与品牌 Logo。
 */

import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildOrderCenterPages } from '../../examples/pro/order-center'
import { putDisplay, type AdminRoute, type AdminStyleConfig, type LoginShellVariant, type PageLayoutConfig } from '@maxid-open/vamis-pro'
import { buildDemoLoginPages, parseLoginLayout } from './login-schema'
import { buildDashboardExtraTabsBody } from '../../examples/pro/benchmark-dashboard-page'
import { buildBenchmarkHiddenRoutes, buildBenchmarkMenuGroups } from '../../examples/pro/benchmark-menu'
import { buildDeclarativeMenuGroup } from '../../examples/pro/benchmark-declarative-pages'

export interface ProDemoShellOptions {
  style?: AdminStyleConfig
  brandName?: string
  role?: 'admin' | 'viewer'
  userName?: string
  loginLayout?: LoginShellVariant
  logo?: string
}

/** 服务端默认下发的品牌 Logo（固定蓝 01；前端 transformSchema 会用本地样式实时计算自适应 Logo 覆盖）。 */
export const PRO_DEMO_LOGO_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#2563eb"/><path d="M6 16H18L30 38L36 27L46 34L38 52H22Z" fill="#ffffff"/><path d="M39 23L45 12H57L49 30Z" fill="#ffffff"/></svg>',
  )

/** 固定白底蓝 V 01 常量（保留导出兼容；运行时 accent 主色面已由白边万能徽章兼顾，不再写死蓝色字标）。 */
export const PRO_DEMO_LOGIN_LOGO_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#ffffff"/><path d="M6 16H18L30 38L36 27L46 34L38 52H22Z" fill="#2563eb"/><path d="M39 23L45 12H57L49 30Z" fill="#2563eb"/></svg>',
  )

const ICON_SVG = {
  dashboard: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  orders: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/></svg>',
  report: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  states: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/></svg>',
  warn: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L2 20h20L12 3z"/><path d="M12 9v5M12 17h.01"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="16" height="16" style="fill:none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>',
}

function key(node: SchemaObject, field: string, value: string): SchemaObject {
  return putDisplay(node, field, value)
}

export function buildProDemoBootstrapConfig(options: ProDemoShellOptions = {}): Record<string, unknown> {
  const role: 'admin' | 'viewer' = options.role === 'viewer' ? 'viewer' : 'admin'
  const brandName = options.brandName ?? 'Vamis Pro 企业控制台'
  const brandCopy = options.brandName ? options.brandName : 'ProDemo.brand'
  const adaptiveLogoUri = options.logo ?? PRO_DEMO_LOGO_URI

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
      labels: { title: 'ProDemo.profile.title', submit: 'ProDemo.profile.submit' },
      fields: [
        { name: 'name', label: 'ProDemo.profile.name', inputType: 'input-text', required: true },
        { name: 'email', label: 'ProDemo.profile.email', inputType: 'input-email' },
        { name: 'bio', label: 'ProDemo.profile.bio', inputType: 'textarea' },
      ],
    },
    password: {
      url: '/api/pro-mock/auth/password',
      labels: { title: 'ProDemo.profile.passwordTitle', submit: 'ProDemo.profile.passwordSubmit' },
    },
  } satisfies PageLayoutConfig

  const statusColumns = [
    key({ name: 'orderNo' }, 'label', 'ProDemo.states.orderNo'),
    key({ name: 'status' }, 'label', 'ProDemo.states.status'),
  ]

  const pages: AdminRoute[] = [
    {
      label: 'ProDemo.nav.dashboard',
      url: '/dashboard',
      icon: ICON_SVG.dashboard,
      schema: {
        ...key(
          key({ type: 'page' }, 'title', 'ProDemo.dashboard.title'),
          'subTitle',
          'ProDemo.dashboard.subtitle',
        ),
        toolbar: key({ type: 'button', level: 'primary', actionType: 'url', url: '/pro/demo/orders' }, 'label', 'ProDemo.dashboard.viewOrders'),
        className: 'pro-demo-page pro-demo-page-dashboard',
        body: [
          {
            type: 'container', bodyClassName: 'pro-metrics',
            body: [
              ['ProDemo.metric.amount', [7, 14, 9, 21, 16, 23, 28]] as const,
              ['ProDemo.metric.count', [1, 2, 2, 4, 4, 5, 6]] as const,
              ['ProDemo.metric.pending', [1, 1, 2, 2, 4, 3, 4]] as const,
              ['ProDemo.metric.approved', [0, 1, 1, 1, 1, 2, 2]] as const,
            ].map(([tplKey, trend]) => ({
              type: 'container', bodyClassName: 'pro-stat',
              body: [
                key({ type: 'tpl' }, 'tpl', tplKey),
                { type: 'sparkline', width: 84, height: 34, value: trend },
              ],
            })),
          },
          ...buildDashboardExtraTabsBody([
            {
              type: 'container', bodyClassName: 'pro-analysis',
              body: [
                {
                  type: 'container', bodyClassName: 'pro-block',
                  body: [
                    key({ type: 'tpl' }, 'tpl', 'ProDemo.chart.amount.title'),
                    { type: 'container', bodyClassName: 'pro-bars', body: [1200, 2350, 890, 0, 5600, 1780, 3100].map((amount, i) => key({
                      type: 'tpl',
                      className: 'pro-bar', style: { '--bar-height': `${amount / 56}%` },
                    }, 'tpl', `ProDemo.chart.bar.${i}`)) },
                  ],
                },
                {
                  type: 'container', bodyClassName: 'pro-block',
                  body: [
                    key({ type: 'tpl' }, 'tpl', 'ProDemo.chart.rank.title'),
                    ...['星河商贸', '青禾科技', '长风物流', '云杉贸易', '远山制造'].map((name, i) => ({
                      type: 'tpl', className: 'pro-rank',
                      tpl: `<b>${i + 1}</b><span>${name}</span><strong>${['5,600', '4,130', '3,100', '1,200', '890'][i]}</strong>`,
                    })),
                  ],
                },
              ],
            },
          ]),
        ],
      },
    },
    {
      label: 'ProDemo.nav.business',
      children: [
        {
          label: 'ProDemo.nav.ordersCenter',
          icon: ICON_SVG.orders,
          children: [
            {
              label: 'ProDemo.nav.orders',
              url: '/orders',
              icon: ICON_SVG.orders,
              schema: key({
                type: 'page',
                className: 'pro-demo-page pro-demo-page-orders',
                body: [
                  key({ type: 'tpl' }, 'tpl', 'ProDemo.orders.hint'),
                  orderCrud,
                ],
              }, 'title', 'ProDemo.nav.orders'),
            },
          ],
        },
        {
          label: 'ProDemo.nav.reports',
          url: '/reports',
          icon: ICON_SVG.report,
          visible: role === 'admin',
          schema: key({
            type: 'page',
            className: 'pro-demo-page pro-demo-page-reports',
            initApi: { method: 'get', url: '/api/pro-mock/auth/profile' },
            body: [
              key({
                type: 'alert',
                level: 'warning',
                visibleOn: '!canViewAdminReport',
              }, 'body', 'ProDemo.reports.forbidden'),
              key({
                type: 'crud',
                api: { method: 'get', url: '/api/pro-mock/admin-report' },
                visibleOn: 'canViewAdminReport',
                columns: [
                  key({ name: 'metric' }, 'label', 'ProDemo.reports.metric'),
                  key({ name: 'value' }, 'label', 'ProDemo.reports.value'),
                ],
              }, 'title', 'ProDemo.reports.metricsTitle'),
            ],
          }, 'title', 'ProDemo.nav.reports'),
        },
        {
          label: 'ProDemo.nav.settings',
          url: '/settings',
          icon: ICON_SVG.settings,
          schema: key({
            type: 'page',
            className: 'pro-demo-page pro-demo-page-settings',
            body: [
              {
                type: 'form',
                wrapWithPanel: false,
                data: { platformName: 'Vamis Pro 企业控制台', platformNameEn: 'Vamis Pro Console', copyright: 'Vamis Demo © 2026' },
                api: { method: 'post', url: '/api/pro-mock/auth/profile' },
                body: [
                  key({ type: 'input-text', name: 'platformName' }, 'label', 'ProDemo.settings.platformName'),
                  key({ type: 'input-text', name: 'platformNameEn' }, 'label', 'ProDemo.settings.platformNameEn'),
                  key({ type: 'input-text', name: 'copyright' }, 'label', 'ProDemo.settings.copyright'),
                  key({ type: 'submit', level: 'primary' }, 'label', 'ProDemo.settings.save'),
                ],
              },
              key({
                type: 'panel',
                body: [
                  {
                    type: 'container',
                    className: 'pro-demo-long-en break-all max-w-full min-w-0 text-xs text-muted-foreground',
                    body: [
                      { type: 'tpl', tpl: 'RequestEndpoint: https://your-tenant-gateway.example.org/api/pro-mock/orders?orderNo=V-2026-000001&status=pending&page=1 — SuperLongEnglishIdentifierForResponsiveWrapVerificationABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' },
                    ],
                  },
                ],
              }, 'title', 'ProDemo.settings.longPreview'),
            ],
          }, 'title', 'ProDemo.nav.settings'),
        },
      ],
    },
    {
      label: 'ProDemo.nav.account',
      children: [
        {
          label: 'ProDemo.nav.profile',
          url: '/profile',
          icon: ICON_SVG.user,
          schema: {
            ...profilePage,
            className: 'pro-demo-page pro-demo-page-profile',
          },
        },
        {
          label: 'ProDemo.nav.states',
          url: '/states',
          icon: ICON_SVG.states,
          schema: key({
            type: 'page',
            className: 'pro-demo-page pro-demo-page-states',
            body: [
              key({ type: 'alert', level: 'info' }, 'body', 'ProDemo.states.intro'),
              {
                type: 'container',
                className: 'pro-demo-state-loading',
                body: [
                  key({ type: 'tpl' }, 'tpl', 'ProDemo.states.loading'),
                  { type: 'crud', name: 'proDemoSlowCrud', perPage: 2, api: { method: 'get', url: '/api/pro-mock/orders', data: { delayMs: 1200 } }, columns: statusColumns },
                ],
              },
              {
                type: 'container',
                className: 'pro-demo-state-empty',
                body: [
                  key({ type: 'tpl' }, 'tpl', 'ProDemo.states.empty'),
                  { type: 'crud', name: 'proDemoEmptyCrud', perPage: 2, api: { method: 'get', url: '/api/pro-mock/orders', data: { mockScenario: 'empty' } }, columns: statusColumns },
                ],
              },
              {
                type: 'container',
                className: 'pro-demo-state-error',
                body: [
                  key({ type: 'tpl' }, 'tpl', 'ProDemo.states.error'),
                  { type: 'crud', name: 'proDemoErrorCrud', perPage: 2, api: { method: 'get', url: '/api/pro-mock/orders', data: { mockScenario: 'businessError' } }, columns: statusColumns },
                ],
              },
            ],
          }, 'title', 'ProDemo.states.title'),
        },
        {
          label: 'ProDemo.nav.exceptions',
          icon: ICON_SVG.warn,
          children: [
            {
              label: 'ProDemo.nav.403',
              url: '/403',
              icon: ICON_SVG.warn,
              schema: {
                layout: 'exception',
                kind: '403',
                homeUrl: '/pro/demo/dashboard',
                homeLabel: 'ProDemo.exception.home',
                showBack: false,
              },
            },
            {
              label: 'ProDemo.nav.404',
              url: '/404',
              icon: ICON_SVG.warn,
              isDefaultPage: true,
              schema: {
                layout: 'exception',
                kind: '404',
                homeUrl: '/pro/demo/dashboard',
                homeLabel: 'ProDemo.exception.home',
                showBack: false,
              },
            },
            {
              label: 'ProDemo.nav.500',
              url: '/500',
              icon: ICON_SVG.warn,
              schema: {
                layout: 'exception',
                kind: '500',
                homeUrl: '/pro/demo/dashboard',
                homeLabel: 'ProDemo.exception.home',
                showBack: false,
              },
            },
          ],
        },
      ],
    },
    {
      label: 'ProDemo.firstPassword.nav',
      url: '/first-password',
      visible: false,
      bare: true,
      schema: key({
        type: 'page',
        className: 'pro-demo-first-password',
        body: [
          key({ type: 'alert', level: 'warning' }, 'body', 'ProDemo.firstPassword.demo'),
          key({ type: 'tpl', className: 'pro-first-password-hint' }, 'tpl', 'ProDemo.firstPassword.hint'),
          {
            type: 'form',
            wrapWithPanel: false,
            api: {
              method: 'post',
              url: '/api/pro-mock/auth/first-password',
              dataType: 'json',
              data: { newPassword: '${newPassword}', confirmPassword: '${confirmPassword}' },
            },
            body: [
              key({ type: 'input-password', name: 'newPassword', required: true }, 'label', 'ProDemo.firstPassword.newPassword'),
              key({
                type: 'input-password',
                name: 'confirmPassword',
                required: true,
                validations: { equalsField: 'newPassword' },
              }, 'label', 'ProDemo.firstPassword.confirmPassword'),
              key({ type: 'submit', level: 'primary', block: true }, 'label', 'ProDemo.firstPassword.submit'),
            ],
          },
        ],
      }, 'title', 'ProDemo.firstPassword.title'),
    },
    ...buildDemoLoginPages(
      adaptiveLogoUri,
      brandName,
      parseLoginLayout(options.loginLayout),
    ),
    ...(buildBenchmarkMenuGroups(role) as unknown as AdminRoute[]),
    ...(buildBenchmarkHiddenRoutes() as unknown as AdminRoute[]),
    buildDeclarativeMenuGroup() as unknown as AdminRoute,
  ]

  const identity = options.userName || (role === 'admin' ? 'ProDemo.identity.admin' : 'ProDemo.identity.guest')
  const accountMenu = key({
    type: 'dropdown-button',
    className: 'pro-header-account',
    label: identity,
    align: 'right',
    level: 'link',
    buttons: [
      key({ type: 'button', actionType: 'url', url: '/pro/demo/profile' }, 'label', 'ProDemo.header.profile'),
      key({ type: 'button', actionType: 'url', url: '/pro/demo/settings' }, 'label', 'ProDemo.header.settings'),
      key({ type: 'button', actionType: 'invoke', handler: 'proDemoControl' }, 'label', 'ProDemo.header.controls'),
      key({ type: 'button', actionType: 'invoke', handler: 'proDemoGuide' }, 'label', 'ProDemo.header.guide'),
      key({ type: 'button', actionType: 'invoke', handler: 'proDemoClearCache' }, 'label', 'ProDemo.header.clearCache'),
      key({ type: 'button', actionType: 'invoke', handler: 'proDemoLogout', level: 'danger' }, 'label', 'ProDemo.header.logout'),
    ],
  }, 'label', identity)
  const header: SchemaObject[] = [
    {
      type: 'container',
      bodyClassName: 'pro-header-actions',
      body: [
        key({
          type: 'button',
          level: 'link',
          actionType: 'dialog',
          dialog: {
            body: [
              key({ type: 'input-text', name: 'globalSearch', clearable: true }, 'placeholder', 'ProDemo.header.search.placeholder'),
              key({ type: 'tpl' }, 'tpl', 'ProDemo.header.search.hint'),
            ],
          },
        }, 'label', 'ProDemo.header.search'),
        key({
          type: 'button',
          className: 'pro-announcement',
          level: 'link',
          actionType: 'dialog',
          dialog: {
            body: [
              key({ type: 'tpl' }, 'tpl', 'ProDemo.header.announcements.body'),
            ],
          },
        }, 'label', 'ProDemo.header.notifications'),
        key({
          type: 'button',
          className: 'pro-header-locale-btn',
          size: 'sm',
          iconOnly: true,
          icon: ICON_SVG.globe,
          actionType: 'invoke',
          handler: 'proDemoToggleLocale',
          tooltipPlacement: 'bottom',
        }, 'title', 'ProDemo.header.localeSwitch'),
        key({ type: 'button', level: 'link', actionType: 'invoke', handler: 'proDemoStyle' }, 'label', 'ProDemo.header.style'),
        accountMenu,
      ],
    },
  ]
  const asideHeader: SchemaObject[] = [
    key({
      type: 'dropdown-button',
      className: 'pro-aside-workspace',
      level: 'link',
      buttons: [
        key({
          type: 'button',
          actionType: 'dialog',
          dialog: { body: [key({ type: 'tpl' }, 'tpl', 'ProDemo.workspace.hqHint')] },
        }, 'label', 'ProDemo.workspace.hq'),
        key({
          type: 'button',
          actionType: 'dialog',
          dialog: { body: [key({ type: 'tpl' }, 'tpl', 'ProDemo.workspace.branchHint')] },
        }, 'label', 'ProDemo.workspace.branch'),
      ],
    }, 'label', 'ProDemo.workspace.current'),
  ]
  const asideFooter: SchemaObject[] = [
    {
      type: 'container',
      className: 'pro-aside-user',
      body: [
        key({ type: 'tpl', className: 'pro-aside-user__name' }, 'tpl', identity),
        key({ type: 'button', level: 'link', actionType: 'url', url: '/pro/demo/settings' }, 'label', 'ProDemo.aside.settings'),
        key({ type: 'button', level: 'link', actionType: 'invoke', handler: 'proDemoGuide' }, 'label', 'ProDemo.aside.help'),
        key({ type: 'button', level: 'link', actionType: 'invoke', handler: 'proDemoLogout' }, 'label', 'ProDemo.header.logout'),
      ],
    },
  ]

  // 纯 JSON Schema：不调用 createAdminApp 预编译；无 type 的登录/页面配置由 pro-admin 运行时统一规范化与编译。
  return {
    type: 'pro-admin',
    viewport: true,
    logo: adaptiveLogoUri,
    brandName: brandCopy,
    collapsibleSidebar: true,
    showBreadcrumb: true,
    header,
    asideHeader,
    asideFooter,
    footer: key({ type: 'tpl', className: 'pro-footer' }, 'tpl', 'ProDemo.footer.copyright'),
    pages: pages as unknown as SchemaObject[],
  }
}

/** 本地完整壳配置组装（测试与本地直写对照用；与 `/bootstrap` 下发结果同源，可纯 JSON 序列化）。 */
export function buildProDemoShellSchema(options: ProDemoShellOptions = {}): SchemaObject & { pages: SchemaObject[] } {
  const base = buildProDemoBootstrapConfig(options)
  const layout = options.style?.layout || 'side'
  const { asideFooter, footer, ...rest } = base
  const merged: Record<string, unknown> = {
    ...rest,
    ...options.style,
    type: 'pro-admin',
    layout,
    brandPlacement: options.style?.brandPlacement === 'aside' ? 'aside' : 'header',
    asideHeader: layout === 'top' ? [] : base.asideHeader,
  }
  if (options.style?.showAsideFooter === true) merged.asideFooter = asideFooter
  if (options.style?.showFooter === true) merged.footer = footer
  return merged as SchemaObject & { pages: SchemaObject[] }
}
