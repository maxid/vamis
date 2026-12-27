import type { LoginPageConfig } from '@maxid-open/vamis-pro'

type DemoLoginPage = { label: string; url: string; schema: LoginPageConfig }

const PAGE_KEYS = {
  '/login': 'ProDemo.login.password',
  '/login/sms': 'ProDemo.login.sms',
  '/login/sso': 'ProDemo.login.sso',
  '/login/verify': 'ProDemo.login.verify',
} as const

/** 路由相对应用根；按钮交给宿主导航，保留演示站的挂载前缀。 */
export function buildDemoLoginPages(logo: string, _brandName: string): DemoLoginPage[] {
  const pages: Array<{ label: string; url: keyof typeof PAGE_KEYS; schema: LoginPageConfig }> = [
    {
      label: PAGE_KEYS['/login'],
      url: '/login',
      schema: {
        mode: 'password',
        api: '/api/pro-mock/auth/login',
        labels: { username: 'ProDemo.login.username' },
        description: 'ProDemo.login.password.desc',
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
      variant: 'center',
      logo,
      title: `${PAGE_KEYS[url]}.title`,
      navigation: pages
        .filter(page => page.url !== url)
        .map(page => ({
          label: PAGE_KEYS[page.url],
          url: `/pro/demo${page.url}`,
        })),
    },
  }))
}
