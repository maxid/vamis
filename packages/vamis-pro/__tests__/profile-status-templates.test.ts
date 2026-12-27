import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  ProCompileError,
  createExceptionPageTemplate,
  createPasswordChangeLogoutSequence,
  createProfilePageTemplate,
  createResultTemplate,
  createSocialSsoButtonFragment,
} from '../src'

type Rec = Record<string, unknown>

function obj(v: unknown): Rec {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {}
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}
function walk(node: unknown, visit: (n: Rec) => void): void {
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit)
    return
  }
  if (!node || typeof node !== 'object') return
  const rec = node as Rec
  visit(rec)
  for (const value of Object.values(rec)) walk(value, visit)
}
function findAll(root: unknown, pred: (n: Rec) => boolean): Rec[] {
  const out: Rec[] = []
  walk(root, (n) => {
    if (pred(n)) out.push(n)
  })
  return out
}
function findNode(root: unknown, pred: (n: Rec) => boolean): Rec | undefined {
  return findAll(root, pred)[0]
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}
function assertPureJson(schema: unknown) {
  const round = JSON.parse(JSON.stringify(schema))
  expect(round).toEqual(schema)
  let hasId = false
  walk(schema, (n) => {
    for (const v of Object.values(n)) {
      if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') throw new Error('non-json value')
    }
    if (n.id !== undefined) hasId = true
  })
  expect(hasId).toBe(false)
}

const profileOpts = () => ({
  profile: {
    url: '/account/profile/save',
    initUrl: '/account/profile/detail',
    method: 'post' as const,
    fieldMapping: { displayName: 'nickName', email: 'mailAddr', bio: 'bioText' },
    fields: [
      { name: 'displayName', label: '昵称标题A', required: true },
      { name: 'email', label: '邮箱标题B', inputType: 'input-email' as const },
      { name: 'bio', label: '简介标题C', inputType: 'textarea' as const, placeholder: '写点简介提示' },
    ],
    labels: { title: '资料区块标题D', submit: '保存资料钮E' },
  },
  password: {
    url: '/account/password/update',
    method: 'post' as const,
    fieldNames: { oldPassword: 'curPwd', newPassword: 'nextPwd', confirmPassword: 'rePwd' },
    fieldMapping: { oldPassword: 'prevSecret', newPassword: 'freshSecret', confirmPassword: 'checkSecret' },
    labels: {
      title: '口令区块标题F',
      oldPassword: '原口令标签G',
      newPassword: '新口令标签H',
      confirmPassword: '确认口令标签I',
      submit: '修改口令钮J',
    },
  },
})

describe('§9.6.2 社交/SSO 按钮片段、Profile/改密与异常/结果模板', () => {
  it('社交/SSO 按钮片段按 {label, icon?, url} 数组生成标准按钮/url 跳转动作列表，零厂商域名常量与零 iframe', () => {
    const items = deepFreeze([
      { label: '企业联合登录A', url: 'https://idp-alpha.example.org/authorize?client_id=a1' },
      { label: '内部身份入口B', url: '/sso/entry-beta', icon: 'fa fa-key' },
      { label: '外部门户登录C', url: '/sso/entry-gamma' },
    ])
    const nodes = createSocialSsoButtonFragment(items)
    expect(nodes).toHaveLength(3)
    expect(nodes[0]).toEqual({
      type: 'button',
      actionType: 'url',
      label: '企业联合登录A',
      url: 'https://idp-alpha.example.org/authorize?client_id=a1',
    })
    expect(nodes[1]).toEqual({
      type: 'button',
      actionType: 'url',
      label: '内部身份入口B',
      url: '/sso/entry-beta',
      icon: 'fa fa-key',
    })
    expect('icon' in nodes[0]).toBe(false)

    // 修改返回节点不影响入参和下一次生成；可选 block/level 参数生效
    nodes[1]!['label'] = '被外部修改'
    expect(createSocialSsoButtonFragment(items)[1]!.label).toBe('内部身份入口B')
    expect(createSocialSsoButtonFragment([], { block: true })).toEqual([])
    expect(createSocialSsoButtonFragment([items[0]!], { block: true, level: 'primary' })[0]).toEqual({
      type: 'button',
      actionType: 'url',
      label: '企业联合登录A',
      url: 'https://idp-alpha.example.org/authorize?client_id=a1',
      level: 'primary',
      block: true,
    })

    // 不允许非数组、非纯对象参数或危险跳转 URL
    expect(() => createSocialSsoButtonFragment(undefined as never)).toThrow(ProCompileError)
    expect(() =>
      createSocialSsoButtonFragment([{ label: '', url: '/x' }]),
    ).toThrow(ProCompileError)
    expect(() =>
      createSocialSsoButtonFragment([{ label: 'X', url: 'javascript:alert(1)' }]),
    ).toThrow(ProCompileError)
    expect(() =>
      createSocialSsoButtonFragment([{ label: 'X', url: '//evil.example.com' }]),
    ).toThrow(ProCompileError)
    expect(() =>
      createSocialSsoButtonFragment([{ label: 'X', url: '/ok', icon: '' }]),
    ).toThrow(ProCompileError)
    assertPureJson(nodes)
  })

  it('Profile 资料/修改密码模板：接口、initApi、字段列表、字段映射、词包与可选改密后登出片段全参数化', () => {
    const opts = deepFreeze(profileOpts())
    const relogin = deepFreeze({ logoutUrl: '/account/session/close', loginUrl: '/login-again', continueOnLogoutError: false })
    const page = createProfilePageTemplate({ ...opts, password: { ...opts.password, onSuccessRelogin: relogin } })
    assertPureJson(page)
    expect(page.type).toBe('page')
    expect(JSON.stringify(page)).not.toContain('iframe')

    const pForm = findNode(page, (n) => n.type === 'form' && obj(n.api).url === '/account/profile/save')!
    expect(pForm).toBeTruthy()
    expect(pForm.initApi).toEqual({ method: 'get', url: '/account/profile/detail' })
    expect(obj(pForm.api).method).toBe('post')
    expect(obj(pForm.api).data).toEqual({
      nickName: '${displayName}',
      mailAddr: '${email}',
      bioText: '${bio}',
    })
    const pItems = arr(pForm.body).map((n) => obj(n))
    expect(pItems[0]).toMatchObject({ type: 'input-text', name: 'displayName', label: '昵称标题A', required: true })
    expect(pItems[1]).toMatchObject({ type: 'input-email', name: 'email', label: '邮箱标题B' })
    expect(pItems[2]).toMatchObject({ type: 'textarea', name: 'bio', label: '简介标题C', placeholder: '写点简介提示' })
    expect(findNode(pForm, (n) => n.type === 'submit')?.label).toBe('保存资料钮E')

    const pwdForm = findNode(page, (n) => n.type === 'form' && obj(n.api).url === '/account/password/update')!
    expect(pwdForm).toBeTruthy()
    expect(obj(pwdForm.api).data).toEqual({
      prevSecret: '${curPwd}',
      freshSecret: '${nextPwd}',
      checkSecret: '${rePwd}',
    })
    for (const [nm, lb] of [['curPwd', '原口令标签G'], ['nextPwd', '新口令标签H'], ['rePwd', '确认口令标签I']] as const) {
      expect(findNode(pwdForm, (n) => n.name === nm)).toMatchObject({ type: 'input-password', label: lb, required: true })
    }
    expect(findNode(pwdForm, (n) => n.type === 'submit')?.label).toBe('修改口令钮J')
    expect(pwdForm.onEvent).toEqual({
      submitSucc: { actions: [createPasswordChangeLogoutSequence(relogin)] },
    })

    // 不传 onSuccessRelogin 时不带 onEvent；initUrl 不传时不生成 initApi
    const plain = createProfilePageTemplate({
      profile: { ...opts.profile, initUrl: undefined },
      password: { url: '/simple/pwd' },
    })
    const plainPwd = findNode(plain, (n) => n.type === 'form' && obj(n.api).url === '/simple/pwd')!
    expect('onEvent' in plainPwd).toBe(false)
    expect('initApi' in findNode(plain, (n) => n.type === 'form' && obj(n.api).url === '/account/profile/save')!).toBe(false)
  })

  it('Profile 参数校验：坏 URL、空字段表、非法字段名/输入类型/映射键名抛 ProCompileError(INVALID_FIELDS)', () => {
    const base = profileOpts()
    const checkInvalid = (fn: () => unknown) => {
      let err: unknown
      try {
        fn()
      } catch (e) {
        err = e
      }
      expect(err).toBeInstanceOf(ProCompileError)
      expect((err as ProCompileError).code).toBe('INVALID_FIELDS')
    }
    checkInvalid(() => createProfilePageTemplate({ ...base, profile: { ...base.profile, url: 'javascript:1' } }))
    checkInvalid(() => createProfilePageTemplate({ ...base, profile: { ...base.profile, initUrl: '//bad' } }))
    checkInvalid(() => createProfilePageTemplate({ ...base, password: { ...base.password, url: '' } }))
    checkInvalid(() => createProfilePageTemplate({ ...base, profile: { ...base.profile, fields: [] } }))
    checkInvalid(() =>
      createProfilePageTemplate({
        ...base,
        profile: { ...base.profile, fields: [{ name: 'bad name', label: 'x' }] },
      }),
    )
    checkInvalid(() =>
      createProfilePageTemplate({
        ...base,
        profile: { ...base.profile, fields: [{ name: 'okName', label: 'x', inputType: 'iframe' as never }] },
      }),
    )
    checkInvalid(() =>
      createProfilePageTemplate({
        ...base,
        profile: { ...base.profile, fieldMapping: { displayName: 'bad key space' } },
      }),
    )
    checkInvalid(() =>
      createProfilePageTemplate({
        ...base,
        password: { ...base.password, onSuccessRelogin: { logoutUrl: 'javascript:1', loginUrl: '/ok' } },
      }),
    )
  })

  it('403/404/500 异常模板：默认词包可覆写、code/标题/描述齐全、返回与回首页按钮按需生成', () => {
    for (const kind of ['403', '404', '500'] as const) {
      const page = createExceptionPageTemplate({
        kind,
        title: `自定义标题-${kind}`,
        description: `自定义说明-${kind}`,
        homeUrl: '/dashboard/home',
        homeLabel: '回工作台',
      })
      assertPureJson(page)
      expect(String(page.className)).toContain(`vamis-exception-page--${kind}`)
      const tpls = findAll(page, (n) => n.type === 'tpl').map((n) => n.tpl)
      expect(tpls).toContain(kind)
      expect(tpls).toContain(`自定义标题-${kind}`)
      expect(tpls).toContain(`自定义说明-${kind}`)
      expect(findNode(page, (n) => n.actionType === 'url')).toMatchObject({
        label: '回工作台',
        url: '/dashboard/home',
      })
      expect(findNode(page, (n) => n.actionType === 'goBack')).toBeTruthy()
    }

    // 默认词包与按钮裁剪
    const def403 = createExceptionPageTemplate({ kind: '403', showBack: false })
    expect(def403).toBeTruthy()
    expect(JSON.stringify(def403)).toContain('Pro.exception.403.title')
    expect(JSON.stringify(def403)).toContain('Pro.exception.403.description')
    expect(findNode(def403, (n) => n.actionType === 'goBack')).toBeUndefined()
    expect(findNode(def403, (n) => n.actionType === 'url')).toBeUndefined()

    expect(() => createExceptionPageTemplate({ kind: '401' as never })).toThrow(ProCompileError)
    expect(() => createExceptionPageTemplate({ kind: '404', homeUrl: 'javascript:alert(1)' })).toThrow(ProCompileError)
  })

  it('结果页模板：四种状态词包与 token 颜色类、描述与动作按钮 URL 参数化', () => {
    const expectedClass: Record<string, string> = {
      success: 'text-success',
      error: 'text-destructive',
      warning: 'text-warning',
      info: 'text-primary',
    }
    for (const kind of ['success', 'error', 'warning', 'info'] as const) {
      const page = createResultTemplate({ kind })
      assertPureJson(page)
      const dumped = JSON.stringify(page)
      expect(dumped).not.toContain('#')
      const titleNode = findAll(page, (n) => n.type === 'tpl').find((n) =>
        String(n.className || '').includes(expectedClass[kind]),
      )
      expect(titleNode, `token class for ${kind}`).toBeTruthy()
    }

    const custom = createResultTemplate({
      kind: 'success',
      title: '工单已提交Q',
      description: '工单号将在稍后短信通知',
      actions: [
        { label: '查看详情页', url: '/orders/detail/1', primary: true },
        { label: '返回列表', url: '/orders' },
      ],
    })
    expect(JSON.stringify(custom)).toContain('工单已提交Q')
    expect(JSON.stringify(custom)).toContain('工单号将在稍后短信通知')
    const btns = findAll(custom, (n) => n.type === 'button' && n.actionType === 'url')
    expect(btns[0]).toMatchObject({ label: '查看详情页', url: '/orders/detail/1', level: 'primary' })
    expect(btns[1]).toMatchObject({ label: '返回列表', url: '/orders' })
    expect('level' in btns[1]!).toBe(false)

    expect(() => createResultTemplate({ kind: 'unknown' as never })).toThrow(ProCompileError)
    expect(() => createResultTemplate({ kind: 'success', actions: [{ label: '坏', url: 'javascript:1' }] })).toThrow(
      ProCompileError,
    )
    expect(() =>
      createResultTemplate({ kind: 'success', actions: [{ label: '', url: '/ok' }] }),
    ).toThrow(ProCompileError)
  })

  it('src/presets 全部模板源码静态守护：零特定接口字段/算法绑定/iframe/原生网络存储/硬编码色值', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const presetsDir = resolve(here, '../src/presets')
    const files = readdirSync(presetsDir).filter((f) => f.endsWith('.ts')).sort()
    expect(files.length).toBeGreaterThanOrEqual(4)
    expect(files).toContain('profile-status.ts')
    for (const file of files) {
      const text = readFileSync(resolve(presetsDir, file), 'utf8')
      expect(text, file).not.toMatch(/\/passport/i)
      expect(text, file).not.toMatch(/ckey/i)
      expect(text, file).not.toMatch(/enable/i)
      expect(text, file).not.toMatch(/\brsa\b/i)
      expect(text, file).not.toMatch(/\bsm2\b/i)
      expect(text, file).not.toMatch(/iframe/i)
      expect(text, file).not.toMatch(/new Function|eval\s*\(/)
      expect(text, file).not.toMatch(/\bfetch\s*\(/)
      expect(text, file).not.toMatch(/localStorage|sessionStorage/)
      expect(text, file).not.toMatch(/Math\.random|Date\.now|new Date\s*\(/)
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(text, file).not.toContain('bg-white')
      expect(text, file).not.toContain('text-black')
      expect(text, file).not.toMatch(/<style/)
      expect(text, file).not.toMatch(/\.vue['"]/)
      const withoutTypeImport = text.replace(/import type\s*\{[^}]*\}\s*from\s*['"]@maxid-open\/vamis-core['"]/g, '')
      expect(withoutTypeImport, file).not.toContain('@maxid-open/vamis-core')
    }
  })
})
