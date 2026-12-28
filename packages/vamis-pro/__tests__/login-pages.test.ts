import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildDemoLoginPages } from '../../../playground/src/pro/server/login-schema'
import { createAdminApp } from '../src'
import { compileLoginPage } from '../src/layouts/login'

function nodes(root: unknown, type: string): SchemaObject[] {
  if (Array.isArray(root)) return root.flatMap(item => nodes(item, type))
  if (!root || typeof root !== 'object') return []
  const node = root as SchemaObject
  return [...(node.type === type ? [node] : []), ...nodes(node.body, type)]
}

describe('§9.7 分路登录', () => {
  it('密码登录只需一个提交地址，不生成其他登录表单或切换状态', () => {
    const page = compileLoginPage({ mode: 'password', api: '/api/login' })
    const forms = nodes(page, 'form')
    expect(forms).toHaveLength(1)
    expect(forms[0]!.api).toEqual({
      method: 'post', url: '/api/login', dataType: 'json',
      data: { username: '${username}', password: '${password}' },
    })
    expect(nodes(page, 'input-text').map(field => field.name)).toEqual(['username'])
    expect(nodes(page, 'input-password')).toMatchObject([{ name: 'password', required: true }])
    expect(nodes(page, 'button')).toHaveLength(0)
    expect(nodes(page, 'submit')).toHaveLength(1)
    expect(JSON.parse(JSON.stringify(page))).toStrictEqual(page)
  })

  it('SDK 登录只写 operation，拒绝未绑定、双重绑定和非法接口', () => {
    const password = { mode: 'password', operation: 'auth.login' } as const
    const page = compileLoginPage({ ...password, fieldMapping: { username: 'account' } })
    expect(nodes(page, 'form')[0]!.api).toEqual({
      method: 'post', operation: 'auth.login', dataType: 'json',
      data: { account: '${username}', password: '${password}' },
    })
    for (const invalid of [
      { mode: 'password' },
      { ...password, api: '/login' },
      { ...password, url: '/login' },
      { ...password, operation: 'auth.login()' },
      { mode: 'password', api: '//example.org' },
      { ...password, layout: 'form' },
      { ...password, type: 'page' },
      { ...password, onClick: () => true },
    ]) expect(() => compileLoginPage(invalid as never)).toThrow(/INVALID_FIELDS/)
  })

  it('短信路由独立发码，发码只传手机号；登录只传手机号和验证码', () => {
    const sms = { mode: 'sms', api: '/api/sms', sendCode: { operation: 'auth.send', countDownVar: 'sms.wait' } } as const
    const page = compileLoginPage(sms)
    expect(nodes(page, 'form')).toMatchObject([{
      api: { url: '/api/sms', data: { phone: '${phone}', smsCode: '${smsCode}' } },
    }])
    expect(nodes(page, 'input-password')).toHaveLength(0)
    expect(nodes(page, 'input-text').map(field => field.name)).toEqual(['phone', 'smsCode'])
    const [send] = nodes(page, 'button')
    expect(send?.countDown).toBe('${sms.wait}')
    expect(send?.api).toEqual({ method: 'post', operation: 'auth.send', dataType: 'json', data: { phone: '${phone}' } })
    const byHttp = compileLoginPage({ ...sms, sendCode: { api: '/api/send' } })
    expect(nodes(byHttp, 'button')[0]).toMatchObject({ api: { url: '/api/send' }, countDown: '${cooldown}' })
    for (const sendCode of [null, {}, { ...sms.sendCode, api: '/api/send' }, { api: '//example.org' }, { api: '/send', countDownVar: 'a()' }]) {
      expect(() => compileLoginPage({ ...sms, sendCode } as never)).toThrow(/INVALID_FIELDS/)
    }
  })

  it('独立短信页等手机号写入表单后才允许发码，遵循自定义字段名', () => {
    const page = compileLoginPage({
      mode: 'sms', api: '/api/sms', sendCode: { api: '/api/send' },
      formFieldNames: { phone: 'mobile' },
    })
    expect(nodes(page, 'button')[0]).toMatchObject({
      disabledOn: '!mobile', api: { data: { phone: '${mobile}' } },
    })
  })

  it('SSO 仅提供跳转按钮，其他登录方式导航与外观、接口无关', () => {
    const links = [{ label: '单点登录', url: 'https://auth.example.org/start' }]
    const navigation = [{ label: '密码登录', url: '/login' }]
    const sso = { mode: 'sso', links, navigation } as const
    for (const variant of ['center', 'split', 'background'] as const) {
      const page = compileLoginPage({ ...sso, layout: 'login', variant })
      expect(page.className).toContain(`vamis-login-shell--${variant}`)
      expect(nodes(page, 'form')).toHaveLength(0)
      expect(nodes(page, 'button')).toMatchObject([
        { ...links[0], actionType: 'url' },
        { ...navigation[0], actionType: 'url' },
      ])
    }
    expect(() => compileLoginPage({ ...sso, links: [] })).toThrow(/INVALID_FIELDS/)
    expect(() => compileLoginPage({ ...sso, navigation: [{ label: '风险地址', url: 'javascript:void(0)' }] })).toThrow(/INVALID_FIELDS/)
    expect(() => compileLoginPage({ ...sso, links: [{ label: '风险地址', url: '//example.org' }] })).toThrow(/INVALID_FIELDS/)
    expect(() => compileLoginPage({ ...sso, api: '/login' } as never)).toThrow(/INVALID_FIELDS/)
  })

  it('二次验证先在本地收集账号，只有第二步提交账号与动态口令', () => {
    const page = compileLoginPage({ mode: 'verify', operation: 'auth.verify' })
    const forms = nodes(page, 'form')
    expect(forms).toHaveLength(2)
    expect(forms[0]!.api).toBeUndefined()
    expect(nodes(forms[0], 'input-text')).toMatchObject([{ name: 'account', required: true }])
    expect(nodes(forms[1], 'input-text')).toMatchObject([{ name: 'otpInput', required: true }])
    expect(forms[1]!.api).toEqual({
      method: 'post', operation: 'auth.verify', dataType: 'json',
      data: { username: '${account}', otpCode: '${otpInput}' },
    })
    expect(nodes(page, 'slider-verify')).toHaveLength(0)
    expect(nodes(page, 'input-password')).toHaveLength(0)
  })

  it('滑块仅属于当前提交表单，票据不能来自外层同名值，也不能覆盖登录字段', () => {
    const slider = {
      challengeApi: '/api/challenge',
      verifyApi: { operation: 'auth.slider.verify' },
      valueField: 'ticket',
      challengeParamMapping: { challengeId: '${challengeId}', offsetX: '${offsetX}' },
    }
    const password = { mode: 'password', api: '/api/login', slider } as const
    for (const config of [
      password,
      { mode: 'sms', api: '/api/sms', sendCode: { api: '/api/send' }, slider },
      { mode: 'verify', operation: 'auth.verify', slider },
    ] as const) {
      const page = compileLoginPage(config)
      expect(nodes(page, 'slider-verify')).toHaveLength(1)
      const form = nodes(page, 'form').find(item => item.api)
      expect(form).toMatchObject({ data: { sliderTicket: '' }, api: { data: { sliderTicket: '${sliderTicket}' } } })
      expect(nodes(form, 'slider-verify')).toMatchObject([{
        name: 'sliderTicket', required: true, valueField: 'ticket',
        challengeApi: { method: 'get', url: '/api/challenge' },
        verifyApi: { method: 'post', operation: 'auth.slider.verify' },
        challengeParamMapping: slider.challengeParamMapping,
      }])
      expect(nodes(form, 'submit')).toHaveLength(1)
    }
    for (const invalid of [
      { ...password, slider: { ...slider, verifyApi: 'javascript:void(0)' } },
      { ...password, formFieldNames: { username: 'sliderTicket' } },
      { ...password, fieldMapping: { password: 'sliderTicket' } },
      { mode: 'sso', links: [{ label: 'SSO', url: '/start' }], slider },
    ]) expect(() => compileLoginPage(invalid as never)).toThrow(/INVALID_FIELDS/)
  })

  it('左右分栏默认把品牌图和系统名放左上，左右占比与右侧无边框可配置', () => {
    const page = compileLoginPage({
      mode: 'password',
      api: '/login',
      variant: 'split',
      logo: '/logo.svg',
      title: '账号登录',
      systemName: '企业控制台',
      brandTitle: '统一入口',
      brandDescription: '品牌说明',
    })
    const brand = (page.body as SchemaObject[]).find((item) => String(item.className || '').includes('vamis-login-shell__brand'))
    expect(brand).toBeTruthy()
    expect(String(brand!.bodyClassName || '')).toContain('vamis-login-shell__brand-body')
    expect(JSON.stringify(brand)).toContain('vamis-login-shell__brand-top')
    expect(JSON.stringify(brand)).toContain('企业控制台')
    expect(nodes(brand, 'image')).toMatchObject([{ src: '/logo.svg', innerClassName: 'no-border' }])
    expect(nodes(page, 'image')).toMatchObject([{ src: '/logo.svg', innerClassName: 'no-border' }])
    expect(String(page.className || '')).toContain('vamis-login-shell--brand-top')
    expect((page.style as Record<string, string>)['--login-split-left']).toBe('50%')

    const ratio = compileLoginPage({
      mode: 'password', api: '/login', variant: 'split', splitRatio: 58, cardChrome: 'plain',
    })
    expect((ratio.style as Record<string, string>)['--login-split-left']).toBe('58%')
    const card = (JSON.stringify(ratio).match(/vamis-login-shell__card[^"]*/g) || []).join(' ')
    expect(card).toContain('is-plain')
    expect(() => compileLoginPage({ mode: 'password', api: '/login', variant: 'split', splitRatio: 10 })).toThrow(/INVALID_FIELDS/)
    expect(() => compileLoginPage({ mode: 'password', api: '/login', variant: 'split', splitRatio: 90 })).toThrow(/INVALID_FIELDS/)
    expect(() => compileLoginPage({ mode: 'password', api: '/login', variant: 'split', brandPosition: 'middle' } as never)).toThrow(/INVALID_FIELDS/)
  })

  it('登录输入框、记住账号、忘记密码和协议确认都走配置，记住账号不进提交体', () => {
    const page = compileLoginPage({
      mode: 'password',
      api: '/login',
      fields: {
        username: { placeholder: '手机号 / 工号', prefix: '账', hideLabel: true, className: 'login-field' },
        password: { placeholder: '请输入登录密码', prefix: '密' },
      },
      remember: { show: true, label: '记住账号', name: 'keepAccount' },
      forgot: { show: true, label: '忘记密码', url: '/recover' },
      agreement: { show: true, required: true, label: '我已阅读并同意协议' },
    })
    const username = nodes(page, 'input-text').find((field) => field.name === 'username')!
    const password = nodes(page, 'input-password').find((field) => field.name === 'password')!
    expect(username).toMatchObject({ placeholder: '手机号 / 工号', prefix: '账', label: false, className: 'login-field' })
    expect(password).toMatchObject({ placeholder: '请输入登录密码', prefix: '密' })
    const remember = nodes(page, 'checkbox').find((field) => field.name === 'keepAccount')
    expect(remember).toMatchObject({ option: '记住账号' })
    expect(JSON.stringify(nodes(page, 'form')[0]!.api)).not.toContain('keepAccount')
    expect(nodes(page, 'button').some((button) => button.actionType === 'url' && button.url === '/recover')).toBe(true)
    expect(nodes(page, 'checkbox').some((field) => field.name === 'agreement')).toBe(true)
    expect(() => compileLoginPage({
      mode: 'password', api: '/login', forgot: { show: true, label: '忘记密码', url: 'javascript:void(0)' },
    })).toThrow(/INVALID_FIELDS/)
  })

  it('各外观复用登录卡片品牌图，图址不能使用脚本或协议相对地址', () => {
    const login = { mode: 'password', api: '/login', title: '企业登录' } as const
    for (const logo of ['/logo.svg', 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E']) {
      const page = compileLoginPage(Object.freeze({ ...login, logo }))
      expect(nodes(page, 'image')).toMatchObject([{ src: logo, innerClassName: 'no-border' }])
      expect(nodes(page, 'tpl')).toMatchObject([{ tpl: '企业登录' }])
    }
    for (const logo of ['//example.org/logo.png', 'javascript:void(0)', 'data:text/html,abc']) {
      expect(() => compileLoginPage({ ...login, logo })).toThrow(/INVALID_FIELDS/)
    }
  })

  it('演示配置只含四个独立入口，三条站内导航不指向自身，仅验证页需要滑块', () => {
    const logo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"/>',
    )
    const pages = buildDemoLoginPages(logo, 'Vamis Pro')
    expect(pages.map(page => page.url)).toEqual(['/login', '/login/sms', '/login/sso', '/login/verify'])
    expect('panel' in pages[0]!.schema && pages[0]!.schema.panel).toBeTruthy()
    expect(pages.slice(1).map(page => ('mode' in page.schema ? page.schema.mode : undefined))).toEqual(['sms', 'sso', 'verify'])
    const sso = pages.find(page => 'mode' in page.schema && page.schema.mode === 'sso')!.schema
    expect(sso.mode === 'sso' && sso.links.map(link => link.url)).toEqual([
      '/pro/demo/login/sso?sso=enterprise',
      '/pro/demo/login/sso?sso=passport',
    ])
    for (const { url, label, schema } of pages) {
      expect(schema).not.toHaveProperty('type')
      expect(schema.navigation).toEqual(pages.filter(page => page.url !== url).map(page => ({
        label: page.label,
        url: `/pro/demo${page.url}`,
      })))
      const compiled = compileLoginPage(schema)
      expect(compiled.className).toContain('vamis-login-shell--split')
      expect(String(compiled.bodyClassName || '')).toContain('vamis-login-shell__body')
      expect(String(compiled.bodyClassName || '')).not.toContain('min-h-screen')
      expect(nodes(compiled, 'image')).toMatchObject([{ src: logo, innerClassName: 'no-border' }])
      expect(nodes(compiled, 'tpl').some((item) => item.tpl === 'ProDemo.login.brandTitle')).toBe(true)
      expect(String(compiled.className || '')).toContain('vamis-login-shell--brand-top')
      expect((compiled.style as Record<string, string>)['--login-split-left']).toBe('52%')
      expect(nodes(compiled, 'tpl').some((item) => item.tpl === `${label}.title`)).toBe(true)
      const kind: string = 'mode' in schema && typeof schema.mode === 'string' ? schema.mode : 'password'
      expect(nodes(compiled, 'form')).toHaveLength(({ password: 1, sms: 1, sso: 0, verify: 2 } as Record<string, number>)[kind])
      expect(nodes(compiled, 'slider-verify')).toHaveLength(kind === 'verify' ? 1 : 0)
      expect(nodes(compiled, 'button').filter(button => button.actionType === 'url' && button.level === 'link').map(button => button.url))
        .toEqual(schema.navigation?.map(item => item.url))
      expect(JSON.parse(JSON.stringify(compiled))).toStrictEqual(compiled)
    }
    const app = createAdminApp({
      brandName: 'Vamis Pro',
      pages: pages.map(page => ({ label: page.label, url: page.url, schema: page.schema })),
    })
    for (const url of ['/login', '/login/sms', '/login/sso', '/login/verify']) {
      expect(app.pages.find(page => page.url === url)).toMatchObject({ bare: true, visible: false })
    }
  })

  it('登录布局开放 panel/body 自定义插槽：字段与接口完全由用户 schema 决定、不改写原对象，admin 按 layout 识别 bare 壳', () => {
    const customForm = {
      type: 'form',
      api: { method: 'post', url: '/api/custom-tenant-login', data: { tenant: '${tenantCode}' } },
      body: [
        { type: 'input-text', name: 'tenantCode', label: '租户编码', required: true },
        { type: 'input-text', name: 'email', label: '企业邮箱' },
        { type: 'submit', label: '进入工作台' },
      ],
    }
    const snapshot = JSON.parse(JSON.stringify(customForm))
    const page = compileLoginPage({ layout: 'login', variant: 'center', panel: customForm })
    expect(customForm).toEqual(snapshot)
    expect(page.className).toContain('vamis-login-shell--center')
    expect(nodes(page, 'input-text').map(field => field.name)).toEqual(['tenantCode', 'email'])
    expect(nodes(page, 'input-password')).toHaveLength(0)
    expect(nodes(page, 'form')[0]!.api).toEqual(customForm.api)

    const multi = compileLoginPage({
      layout: 'login',
      body: [customForm, { type: 'tpl', tpl: '自定义底部说明' }],
    })
    expect(nodes(multi, 'input-text').map(field => field.name)).toEqual(['tenantCode', 'email'])
    expect(nodes(multi, 'tpl').some(item => item.tpl === '自定义底部说明')).toBe(true)

    const app = createAdminApp({
      brandName: 'Vamis Pro',
      pages: [{ label: '自定义登录', url: '/login', schema: { layout: 'login', variant: 'split', panel: customForm } }],
    })
    expect(app.pages.find(item => item.url === '/login')).toMatchObject({ bare: true, visible: false })
    const adminPageSchema = app.pages.find(item => item.url === '/login')!.schema as SchemaObject
    expect(String(adminPageSchema.className || '')).toContain('vamis-login-shell--split')
    expect(nodes(adminPageSchema, 'input-text').map(field => field.name)).toEqual(['tenantCode', 'email'])

    for (const bad of [
      { layout: 'login' },
      { layout: 'login', panel: customForm, body: [customForm] },
      { layout: 'login', panel: customForm, mode: 'password', api: '/api/login' },
      { layout: 'login', panel: {} },
      { layout: 'login', body: [{}] },
      { layout: 'login', body: {} },
    ]) expect(() => compileLoginPage(bad as never)).toThrow(/INVALID_FIELDS/)

    const demoPassword = buildDemoLoginPages('https://example.org/logo.svg', 'Vamis Pro').find(p => p.url === '/login')!.schema
    expect(demoPassword).toHaveProperty('panel')
    expect(demoPassword).not.toHaveProperty('mode')
    const compiledDemo = compileLoginPage(demoPassword)
    const demoButtons = nodes(compiledDemo, 'button').filter(button => button.actionType === 'setValue')
    expect(demoButtons.map(button => button.label)).toEqual(['admin', 'viewer'])
  })
})
