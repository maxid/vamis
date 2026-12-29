import type { SchemaObject } from '@maxid-open/vamis-core'
import { createCredentialForm, type LoginPageConfig, type LoginShellVariant } from '@maxid-open/vamis-pro'

type DemoLoginPage = { label: string; url: string; bare?: boolean; visible?: boolean; schema: LoginPageConfig }

/** 演示站自己的演示口令（业务数据，不下沉到通用布局契约）。 */
const DEMO_PASSWORD_ACCOUNTS = [
  { username: 'admin', password: 'demo-admin-pwd' },
  { username: 'viewer', password: 'demo-viewer-pwd' },
] as const

/**
 * 密码登录面板完全由演示站 schema 组装：预置函数只负责生成基础凭据表单，
 * 演示账号分段填入由演示站自己往表单 body 插入普通 setValue 按钮节点实现。
 */
function buildDemoPasswordPanel(): SchemaObject {
  const form = createCredentialForm(
    {
      labels: { username: 'ProDemo.login.username' },
      fields: {
        username: { placeholder: 'ProDemo.login.username.placeholder', hideLabel: true },
        password: { placeholder: 'ProDemo.login.password.placeholder', hideLabel: true },
      },
      remember: { show: true, label: 'ProDemo.login.remember' },
      agreement: { show: true, required: true, label: 'ProDemo.login.agreement' },
    },
    { mode: 'password', submit: { url: '/api/pro-mock/auth/login' } },
  )
  const quickRow: SchemaObject = {
    type: 'container',
    className: 'pro-login-quick-accounts',
    bodyClassName: 'pro-login-quick-accounts__row',
    body: [
      { type: 'tpl', className: 'pro-login-quick-accounts__hint', tpl: 'ProDemo.login.quickAccountsLabel' },
      {
        type: 'container',
        className: 'pro-login-quick-accounts__seg',
        bodyClassName: 'pro-login-quick-accounts__seg-body',
        body: DEMO_PASSWORD_ACCOUNTS.map(account => ({
          type: 'button',
          actionType: 'setValue',
          size: 'xs',
          label: account.username,
          title: 'ProDemo.login.quickAccountFill',
          className: {
            'pro-login-quick-account': true,
            'is-active': `username === ${JSON.stringify(account.username)}`,
          },
          args: { value: { username: account.username, password: account.password } },
        })),
      },
    ],
  }
  const fields = form.body
  if (Array.isArray(fields)) form.body = [quickRow, ...fields]
  form.data = { username: 'admin', password: 'demo-admin-pwd', agreement: true }
  return form
}

export function parseLoginLayout(value: unknown): LoginShellVariant {
  return value === 'center' || value === 'background' || value === 'split' ? value : 'split'
}

const PAGE_KEYS = {
  '/login': 'ProDemo.login.password',
  '/login/sms': 'ProDemo.login.sms',
  '/login/sso': 'ProDemo.login.sso',
  '/login/verify': 'ProDemo.login.verify',
} as const

/** 路由相对应用根；按钮交给宿主导航，保留演示站的挂载前缀。默认左右分栏，可用 variant 切居中 / 背景。 */
export function buildDemoLoginPages(
  logo: string,
  _brandName: string,
  variant: LoginShellVariant = 'split',
): DemoLoginPage[] {
  const pages: Array<{ label: string; url: keyof typeof PAGE_KEYS; schema: LoginPageConfig }> = [
    {
      label: PAGE_KEYS['/login'],
      url: '/login',
      schema: {
        panel: buildDemoPasswordPanel(),
      },
    },
    {
      label: PAGE_KEYS['/login/sms'],
      url: '/login/sms',
      schema: {
        mode: 'sms',
        api: '/api/pro-mock/auth/sms-login',
        sendCode: { api: '/api/pro-mock/auth/sms/send', countDownVar: 'cooldown' },
        description: 'ProDemo.login.sms.desc',
        fields: {
          phone: { placeholder: 'ProDemo.login.phone.placeholder', hideLabel: true },
          smsCode: { placeholder: 'ProDemo.login.smsCode.placeholder', hideLabel: true },
        },
        remember: { show: true, label: 'ProDemo.login.remember' },
        agreement: { show: true, required: true, label: 'ProDemo.login.agreement' },
      },
    },
    {
      label: PAGE_KEYS['/login/sso'],
      url: '/login/sso',
      schema: {
        mode: 'sso',
        links: [
          { label: 'ProDemo.login.sso.enterprise', url: '/pro/demo/login/sso?sso=enterprise' },
          { label: 'ProDemo.login.sso.portal', url: '/pro/demo/login/sso?sso=passport' },
        ],
        description: 'ProDemo.login.sso.desc',
      },
    },
    {
      label: PAGE_KEYS['/login/verify'],
      url: '/login/verify',
      schema: {
        mode: 'verify',
        api: '/api/pro-mock/auth/2fa/login',
        description: 'ProDemo.login.verify.desc',
        slider: {
          challengeApi: '/api/pro-mock/auth/slider/challenge',
          verifyApi: '/api/pro-mock/auth/slider/verify',
          challengeParamMapping: { challengeId: '${challengeId}', offsetX: '${offsetX}' },
          valueField: 'ticket',
        },
      },
    },
  ]
  return pages.map(({ label, url, schema }) => ({
    label,
    url,
    bare: true,
    visible: false,
    schema: {
      ...schema,
      layout: 'login',
      variant,
      logo,
      title: `${PAGE_KEYS[url]}.title`,
      systemName: 'ProDemo.login.brandTitle',
      brandTitle: 'ProDemo.login.brandHeadline',
      brandDescription: 'ProDemo.login.brandDescription',
      brandStyle: 'accent',
      brandPosition: 'top-start',
      splitRatio: 52,
      cardChrome: 'plain',
      brandFeatures: [
        { title: 'ProDemo.login.feature.entry', description: 'ProDemo.login.feature.entry.desc', mark: 'ProDemo.login.feature.entry.mark' },
        { title: 'ProDemo.login.feature.role', description: 'ProDemo.login.feature.role.desc', mark: 'ProDemo.login.feature.role.mark' },
        { title: 'ProDemo.login.feature.guard', description: 'ProDemo.login.feature.guard.desc', mark: 'ProDemo.login.feature.guard.mark' },
      ],
      brandFooter: 'ProDemo.footer.copyright',
      navigation: pages
        .filter(page => page.url !== url)
        .map(page => ({
          label: PAGE_KEYS[page.url],
          url: `/pro/demo${page.url}`,
        })),
    },
  }))
}
