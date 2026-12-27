import type { LoginPageConfig } from '@maxid-open/vamis-pro'

type DemoLoginPage = { label: string; url: string; schema: LoginPageConfig }

/** 路由相对应用根；按钮交给宿主导航，保留演示站的挂载前缀。 */
export function buildDemoLoginPages(logo: string, brandName: string): DemoLoginPage[] {
  const pages: DemoLoginPage[] = [
    {
      label: '密码登录',
      url: '/login',
      schema: {
        mode: 'password',
        api: '/api/pro-mock/auth/login',
        labels: { username: '用户名' },
        description: '演示账号：admin / demo-admin-pwd 或 viewer / demo-viewer-pwd',
      },
    },
    {
      label: '短信登录',
      url: '/login/sms',
      schema: {
        mode: 'sms',
        api: '/api/pro-mock/auth/sms-login',
        sendCode: { api: '/api/pro-mock/auth/sms/send', countDownVar: 'cooldown' },
        description: '输入任意手机号，演示验证码为 246810。',
      },
    },
    {
      label: '单点登录',
      url: '/login/sso',
      schema: {
        mode: 'sso',
        links: [
          { label: '企业 SSO 登录', url: '/pro/demo/login/sso?sso=enterprise' },
          { label: '统一身份入口', url: '/pro/demo/login/sso?sso=passport' },
        ],
        description: '仅演示站内跳转，不连接外部身份服务。',
      },
    },
    {
      label: '二次验证',
      url: '/login/verify',
      schema: {
        mode: 'verify',
        api: '/api/pro-mock/auth/2fa/login',
        description: '演示账号：admin 或 viewer，动态口令为 888888。',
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
      title: `${brandName} · ${label}`,
      navigation: pages
        .filter(page => page.url !== url)
        .map(page => ({ label: page.label, url: `/pro/demo${page.url}` })),
    },
  }))
}
