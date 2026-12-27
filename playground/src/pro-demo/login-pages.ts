import type { LoginPageConfig, LoginShellVariant } from '@maxid-open/vamis-pro'

type DemoLoginPage = { label: string; url: string; schema: LoginPageConfig }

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
        mode: 'password',
        api: '/api/pro-mock/auth/login',
        labels: { username: 'ProDemo.login.username' },
        quickAccounts: [
          { username: 'admin', password: 'demo-admin-pwd' },
          { username: 'viewer', password: 'demo-viewer-pwd' },
        ],
        fields: {
          username: { placeholder: 'ProDemo.login.username.placeholder', hideLabel: true },
          password: { placeholder: 'ProDemo.login.password.placeholder', hideLabel: true },
        },
        remember: { show: true, label: 'ProDemo.login.remember' },
        agreement: { show: true, required: true, label: 'ProDemo.login.agreement' },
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
