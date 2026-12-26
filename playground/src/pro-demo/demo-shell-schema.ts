/**
 * Pro 全站示例外壳 Schema（企业后台完整形态 + bare 无壳登录页）。
 * 页面全部为内嵌 Schema，接口走文档站双通道 Mock `/api/pro-mock/`；纯函数组装、每次返回全新对象。
 */

import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildOrderCenterPages } from '../examples/pro/order-center'
import { createSocialSsoButtonFragment } from '../../../packages/vamis-pro/src/presets/profile-status'
import { createMultiStepPanelTemplate } from '../../../packages/vamis-pro/src/presets/auth-multistep'
import {
  createExceptionPageTemplate,
  createProfilePageTemplate,
} from '../../../packages/vamis-pro/src/presets/profile-status'
import {
  createCredentialSmsPanelTemplate,
  createLoginShellTemplate,
} from '../../../packages/vamis-pro/src/presets/auth-login'

export interface ProDemoShellOptions {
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

/** 左侧品牌区矢量数据看板插画（纯内联 SVG，无外部图片依赖）。 */
const HERO_ILLUSTRATION_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 240"><rect width="420" height="240" rx="16" fill="#ffffff" fill-opacity="0.75"/><rect x="24" y="24" width="150" height="90" rx="10" fill="#dbeafe"/><polyline points="36,96 62,80 88,88 114,58 144,66 162,44" fill="none" stroke="#2563eb" stroke-width="4" stroke-linecap="round"/><rect x="190" y="24" width="206" height="44" rx="8" fill="#eff6ff"/><text x="204" y="52" font-family="sans-serif" font-size="15" fill="#1d4ed8">Vamis Pro Analytics</text><circle cx="240" cy="148" r="42" fill="none" stroke="#93c5fd" stroke-width="16"/><circle cx="240" cy="148" r="42" fill="none" stroke="#2563eb" stroke-width="16" stroke-dasharray="170 264"/><rect x="300" y="118" width="96" height="16" rx="4" fill="#bfdbfe"/><rect x="300" y="144" width="76" height="12" rx="4" fill="#dbeafe"/><rect x="300" y="164" width="88" height="12" rx="4" fill="#dbeafe"/><rect x="24" y="132" width="150" height="84" rx="10" fill="#eff6ff"/><rect x="40" y="176" width="16" height="28" rx="3" fill="#60a5fa"/><rect x="68" y="162" width="16" height="42" rx="3" fill="#3b82f6"/><rect x="96" y="150" width="16" height="54" rx="3" fill="#2563eb"/><rect x="124" y="170" width="16" height="34" rx="3" fill="#60a5fa"/><rect x="150" y="156" width="12" height="48" rx="3" fill="#1d4ed8"/></svg>',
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

function buildDemoLoginPageSchema(): SchemaObject {
  const panel = createCredentialSmsPanelTemplate({
    urls: {
      password: '/api/pro-mock/auth/login',
      sms: '/api/pro-mock/auth/sms-login',
      sendCode: '/api/pro-mock/auth/sms/send',
    },
    countDownVar: 'cooldown',
    labels: {
      modePassword: '账号密码',
      modeSms: '短信登录',
      username: '用户名',
      password: '密码',
      phone: '手机号',
      smsCode: '验证码',
      sendCode: '获取验证码',
      submitPassword: '登录',
      submitSms: '登录',
      agreement: '已阅读并同意演示协议',
    },
  })
  if (Array.isArray(panel.body)) {
    panel.body.push(
      {
        type: 'alert',
        level: 'info',
        body: '演示账号：admin / demo-admin-pwd（管理员）或 viewer / demo-viewer-pwd（访客）；短信登录验证码：246810',
        className: 'mt-3 text-xs',
      },
      {
        type: 'container',
        className: 'pro-demo-login-slider mt-4 border-t pt-3',
        body: [
          { type: 'tpl', tpl: '<p class="mb-2 text-xs font-medium text-muted-foreground">滑块行为验证演示（独立体验区，键盘 End 到底后 Enter 可直接验证）</p>' },
          {
            type: 'form',
            wrapWithPanel: false,
            body: [
              {
                type: 'slider-verify',
                name: 'sliderTicket',
                label: '安全滑块',
                valueField: 'ticket',
                challengeApi: { method: 'get', url: '/api/pro-mock/auth/slider/challenge' },
                verifyApi: { method: 'post', url: '/api/pro-mock/auth/slider/verify' },
                challengeParamMapping: { challengeId: '${challengeId}', offsetX: '${offsetX}' },
                resetOnFail: true,
              },
            ],
          },
        ],
      },
      {
        type: 'container',
        className: 'pro-demo-login-sso mt-3 border-t pt-3',
        body: [
          { type: 'tpl', tpl: '<p class="mb-2 text-xs text-muted-foreground">更多登录方式（社交 / SSO URL 跳转片段，点击跳转演示参数）：</p>' },
          ...createSocialSsoButtonFragment([
            { label: '企业 SSO 登录', url: '/pro/demo/login?sso=enterprise' },
            { label: '统一身份入口', url: '/pro/demo/login?sso=passport' },
          ], { level: 'default' }),
        ],
      },
      {
        type: 'container',
        className: 'pro-demo-login-2fa mt-3 border-t pt-3',
        body: [
          { type: 'tpl', tpl: '<p class="mb-2 text-xs font-medium text-muted-foreground">2FA 两步验证登录演示（账号填 admin 或 viewer，演示动态口令 888888）</p>' },
          createMultiStepPanelTemplate({
            stateField: 'tfaStep',
            hostName: 'proDemoTfaHost',
            initialStep: 'step1',
            initialData: { tfaAccount: 'viewer' },
            steps: [
              {
                value: 'step1',
                panel: {
                  type: 'form',
                  wrapWithPanel: false,
                  data: { account: 'viewer' },
                  body: [
                    { type: 'input-text', name: 'account', label: '企业账号', required: true },
                    {
                      type: 'button',
                      label: '下一步：输入动态口令',
                      actionType: 'setValue',
                      target: 'proDemoTfaHost',
                      args: { value: { tfaStep: 'step2', tfaAccount: '${account}' } },
                    },
                  ],
                },
              },
              {
                value: 'step2',
                panel: {
                  type: 'form',
                  wrapWithPanel: false,
                  api: {
                    method: 'post',
                    url: '/api/pro-mock/auth/2fa/login',
                    dataType: 'json',
                    data: { username: '${tfaAccount}', otpCode: '${otpInput}' },
                  },
                  body: [
                    { type: 'hidden', name: 'tfaAccount' },
                    { type: 'input-text', name: 'otpInput', label: '动态口令', required: true },
                    {
                      type: 'button',
                      label: '上一步',
                      actionType: 'setValue',
                      target: 'proDemoTfaHost',
                      args: { value: { tfaStep: 'step1' } },
                    },
                    { type: 'submit', label: '验证并登录', level: 'primary', primary: true },
                  ],
                },
              },
            ],
          }),
        ],
      },
    )
  }

  const shell = createLoginShellTemplate({
    variant: 'split',
    title: '账户登录',
    description: '欢迎回来，请登录您的企业账号',
    brandTitle: 'Vamis Pro 企业控制台',
    brandDescription: '预置企业后台 Schema 模板 · 多页路由加载 · 标准 Vamis 运行时',
    panel,
  })

  const brandNode = Array.isArray(shell.body) ? (shell.body[0] as SchemaObject | undefined) : undefined
  if (brandNode && Array.isArray(brandNode.body)) {
    brandNode.body.unshift(
      { type: 'image', src: PRO_DEMO_LOGO_URI, width: 48, height: 48, className: 'mb-4 block rounded-lg' },
      { type: 'image', src: HERO_ILLUSTRATION_URI, className: 'my-6 block w-full rounded-xl' },
      { type: 'tpl', tpl: '<ul class="list-disc space-y-2 pl-5 text-sm text-foreground"><li>多页 App 外壳与宿主路由深链同步</li><li>角色菜单与权限投影、订单审核写闭环</li><li>运行端纯 JSON 挂载，无生成包依赖</li></ul>' },
    )
  }
  return shell
}

export function buildProDemoShellSchema(options: ProDemoShellOptions = {}): SchemaObject & {
  logo: string
  brandName: string
  collapsibleSidebar: boolean
  showBreadcrumb: boolean
  header: SchemaObject[]
  pages: Array<Record<string, unknown>>
} {
  const role: 'admin' | 'viewer' = options.role === 'viewer' ? 'viewer' : 'admin'
  const brandName = options.brandName ?? 'Vamis Pro 企业控制台'

  const orderPages = buildOrderCenterPages('zh-CN', role, '/api/pro-mock/orders', 2, {
    enableApprove: true,
    approveUrl: '/api/pro-mock/orders/{id}/approve',
  })
  const orderCrud = { ...((orderPages[1]!.schema as SchemaObject).body as Record<string, unknown>) }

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

  const pages: Array<Record<string, unknown>> = [
    {
      label: '工作台',
      url: '/dashboard',
      icon: ICON_SVG.dashboard,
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
            body: [{ type: 'tpl', tpl: '趋势图占位区：近 7 日模拟走势 ▁▃▂▅▆▃▇（全部为演示数据）' }],
          },
          {
            type: 'panel',
            title: '公告',
            body: [
              { type: 'tpl', tpl: '<p>• 欢迎来到 Vamis Pro 全站示例，右上角下拉可进入个人中心或退出登录。</p><p>• 订单中心支持分页、筛选、详情抽屉与审核写闭环（均为演示数据）。</p>' },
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
            className: `pro-demo-page pro-demo-page-profile ${String(profilePage.className || '')}`.trim(),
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
          icon: ICON_SVG.warn,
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
          icon: ICON_SVG.warn,
          schema: createExceptionPageTemplate({
            kind: '500',
            homeUrl: '/pro/demo/dashboard',
            homeLabel: '返回工作台',
            showBack: false,
          }),
        },
      ],
    },
    {
      label: '登录',
      url: '/login',
      bare: true,
      visible: false,
      schema: buildDemoLoginPageSchema(),
    },
  ]

  const userLabel = options.userName || (role === 'admin' ? '系统管理员' : '访客用户')
  const header: SchemaObject[] = [
    {
      type: 'container',
      className: 'ml-auto flex items-center gap-2',
      body: [
        {
          type: 'button',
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
            { type: 'button', label: '清理演示缓存', actionType: 'invoke', handler: 'proDemoClearCache' },
            { type: 'button', label: '退出登录', actionType: 'invoke', handler: 'proDemoLogout', level: 'danger' },
          ],
        },
      ],
    },
  ]

  const result: SchemaObject & {
    logo: string
    brandName: string
    collapsibleSidebar: boolean
    showBreadcrumb: boolean
    header: SchemaObject[]
    pages: Array<Record<string, unknown>>
  } = {
    type: 'app',
    logo: PRO_DEMO_LOGO_URI,
    brandName,
    collapsibleSidebar: true,
    showBreadcrumb: true,
    header,
    pages,
  }
  return JSON.parse(JSON.stringify(result))
}
