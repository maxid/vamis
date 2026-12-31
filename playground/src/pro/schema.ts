/**
 * 【前端 Schema】Pro 全站示例的挂载配置（纯 JSON、可无损序列化）。
 * 业务菜单与页面全部由 `GET /api/pro-mock/bootstrap` 接口下发；
 * 会话、Bearer、登录守卫、首登强制改密、记住账号、子路径 basePath 换算全部由 `pro-admin` 内聚执行。
 */

import type { SchemaObject } from '@maxid-open/vamis-core'
import type { AdminStyleConfig, LoginShellVariant } from '@maxid-open/vamis-pro'

export const PRO_DEMO_BASE_PATH = '/pro/demo'
export const PRO_DEMO_SESSION_KEY = 'vamis-pro-demo-session'
export const proDemoCacheScope: Record<string, unknown> = { userId: 'admin' }

export function parseProDemoLoginLayout(value: unknown): LoginShellVariant {
  return value === 'center' || value === 'background' || value === 'split' ? value : 'split'
}

export function buildProDemoAdminSchema(input: {
  role: 'admin' | 'manager' | 'viewer'
  loginLayout: LoginShellVariant
  logo?: string
}): SchemaObject {
  return {
    type: 'pro-admin',
    schemaUrl: `/api/pro-mock/bootstrap?role=${input.role}&loginLayout=${input.loginLayout}`,
    basePath: PRO_DEMO_BASE_PATH,
    home: '/dashboard',
    loginRoutes: ['/login', '/login/sms', '/login/sso', '/login/verify', '/register', '/register-result'],
    loginEndpoints: ['/api/pro-mock/auth/login', '/api/pro-mock/auth/sms-login', '/api/pro-mock/auth/2fa/login'],
    storageKey: PRO_DEMO_SESSION_KEY,
    access: {
      accessMode: 'frontend',
      subjectApi: `/api/pro-mock/auth/subject?role=${input.role}`,
      onDeny: 'hide',
    },
    logoutUrl: '/api/pro-mock/auth/logout',
    viewport: true,
    progressBar: true,
    schemaViewer: true,
    motion: { sidebar: true, submenu: true, flyout: true, page: 'fade', durationMs: 280 },
    preferences: {
      enabled: true,
      namespace: 'vamis-pro-demo-prefs',
      persistKeys: [
        'theme',
        'dark',
        'density',
        'chromeRadius',
        'brandColor',
        'progressBar',
        'motion',
        'menuStyle',
      ],
      defaults: { progressBar: true, motion: true },
    },
    ...(input.logo ? { logo: input.logo } : {}),
    mustChangePassword: {
      field: 'firstLogin',
      url: '/first-password',
    },
    rememberAccount: {
      fields: ['username', 'phone'],
      storageKey: 'vamis-pro-demo-remember-account',
    },
  }
}

/** 扩展点 `hooks.transformSchema` 示例：把本地样式设计器配置与自适应 LOGO 叠加到接口下发的纯 JSON 上。 */
export function applyProDemoStyleOverlay(
  raw: SchemaObject,
  style: AdminStyleConfig | undefined,
  logo: string,
): SchemaObject {
  const next = JSON.parse(JSON.stringify(raw)) as SchemaObject
  const layout = style?.layout || 'side'
  Object.assign(next, style || {})
  next.layout = layout
  next.brandPlacement = style?.brandPlacement === 'aside' ? 'aside' : 'header'
  next.logo = logo
  next.showFooter = style?.showFooter === true
  next.showAsideFooter = style?.showAsideFooter === true
  if (!next.showFooter) delete next.footer
  if (!next.showAsideFooter) delete next.asideFooter
  if (layout === 'top') next.asideHeader = []
  next.brandName = next.brandName || 'ProDemo.brand'

  const patchLoginLogo = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return
    for (const item of nodes) {
      if (!item || typeof item !== 'object') continue
      const route = item as Record<string, unknown>
      if (Array.isArray(route.children)) patchLoginLogo(route.children)
      const s = route.schema
      if (!s || typeof s !== 'object') continue
      const so = s as Record<string, unknown>
      if (so.layout === 'login' || so.type === 'pro-login' || ['password', 'sms', 'sso', 'verify'].includes(String(so.mode))) {
        so.logo = logo
      }
    }
  }
  patchLoginLogo(next.pages)
  return next
}
