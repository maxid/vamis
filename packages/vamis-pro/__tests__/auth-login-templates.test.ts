import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  ProCompileError,
  createCredentialSmsPanelTemplate,
  createLoginShellTemplate,
  type CredentialSmsPanelOptions,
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
function findNode(root: unknown, pred: (n: Rec) => boolean): Rec | undefined {
  let found: Rec | undefined
  walk(root, (n) => {
    if (!found && pred(n)) found = n
  })
  return found
}
function findAll(root: unknown, pred: (n: Rec) => boolean): Rec[] {
  const out: Rec[] = []
  walk(root, (n) => {
    if (pred(n)) out.push(n)
  })
  return out
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}
function noFunctions(root: unknown): boolean {
  let ok = true
  walk(root, (n) => {
    for (const v of Object.values(n)) {
      if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') ok = false
    }
  })
  return ok
}

const basePanelOptions = (): CredentialSmsPanelOptions => ({
  urls: {
    password: '/api/acct/verify-pair',
    sms: '/api/acct/verify-otp',
    sendCode: '/api/acct/otp-dispatch',
  },
  countDownVar: 'otpCooldownSec',
})

const findSlot = (shell: Rec): Rec => {
  const slot = findNode(shell, (n) => n.type === 'container' && n.name === 'authPanelSlot')
  expect(slot, 'authPanelSlot container must exist').toBeTruthy()
  return slot!
}

describe('§9.6.2 通用预置登录骨架与账号密码/短信面板模板', () => {
  it('三套外观骨架（center/split/background）差异只在外层容器与 class，内部认证面板区子树完全一致', () => {
    const customPanel = {
      type: 'container',
      className: 'custom-injected-panel',
      body: [{ type: 'tpl', tpl: '自定义认证槽位' }],
    }
    const snapshots = (['center', 'split', 'background'] as const).map((variant) =>
      createLoginShellTemplate({ variant, panel: customPanel }),
    )
    for (const s of snapshots) {
      expect(s.type).toBe('container')
      const slot = findSlot(s)
      expect(arr(slot.body)).toHaveLength(1)
      expect(arr(slot.body)[0]).toEqual(customPanel)
    }
    expect(findSlot(snapshots[0])).toEqual(findSlot(snapshots[1]))
    expect(findSlot(snapshots[1])).toEqual(findSlot(snapshots[2]))

    // 三种外观外层 class 互不相同，且内部 panel 子树不含外观变体 class
    const rootClasses = snapshots.map((s) => String(s.className || ''))
    expect(new Set(rootClasses).size).toBe(3)
    expect(rootClasses[0]).toContain('vamis-login-shell--center')
    expect(rootClasses[1]).toContain('vamis-login-shell--split')
    expect(rootClasses[2]).toContain('vamis-login-shell--background')
    const slotDump = JSON.stringify(findSlot(snapshots[0]))
    expect(slotDump).not.toContain('vamis-login-shell--')
    expect(customPanel.className).toBe('custom-injected-panel')
  })

  it('骨架支持模板内置面板组合参数 panelOptions，与直接生成面板结果深等且换外观不换逻辑', () => {
    const opts = deepFreeze(basePanelOptions())
    const directPanel = createCredentialSmsPanelTemplate(opts)
    const variants = (['center', 'split', 'background'] as const).map((variant) =>
      createLoginShellTemplate({ variant, panelOptions: opts, title: '统一登录标题', description: '副标题说明' }),
    )
    for (const shell of variants) {
      expect(arr(findSlot(shell).body)[0]).toEqual(directPanel)
    }
    expect(JSON.stringify(variants[0])).toContain('统一登录标题')
    expect(JSON.stringify(variants[0])).toContain('副标题说明')
  })

  it('纯函数组装：输出为纯 JSON（无函数/脚本/随机 ID/时间戳）、深拷贝不共享可变引用、不改写冻结入参', () => {
    const customPanel = deepFreeze({
      type: 'form',
      api: { method: 'post', url: '/api/custom-submit', data: { a: '${a}' } },
      body: [{ type: 'input-text', name: 'a', label: 'A' }],
    })
    const opts = deepFreeze({
      ...basePanelOptions(),
      fieldMapping: { username: 'uKey', password: 'pKey' },
      labels: { username: '自定义账号' },
      agreement: { show: true, label: '自定义协议' },
    })

    for (const variant of ['center', 'split', 'background'] as const) {
      const first = createLoginShellTemplate({ variant, panel: customPanel })
      const second = createLoginShellTemplate({ variant, panel: customPanel })
      expect(first).toEqual(second)
      expect(JSON.stringify(first)).toBe(JSON.stringify(second))
      expect(JSON.parse(JSON.stringify(first))).toEqual(first)
      expect(noFunctions(first)).toBe(true)
      let hasRandomId = false
      walk(first, (n) => {
        if (n.id !== undefined) hasRandomId = true
      })
      expect(hasRandomId).toBe(false)
    }

    const a = createCredentialSmsPanelTemplate(opts)
    const b = createCredentialSmsPanelTemplate(opts)
    expect(a).toEqual(b)
    expect(noFunctions(a)).toBe(true)

    // 修改第一次输出与内部嵌套对象，不影响第二次输出和原始冻结入参
    a['data'] = { mutated: true }
    const aPwdApi = findNode(a, (n) => n.type === 'form')?.api as Rec
    ;(aPwdApi.data as Rec).injected = 'polluted'
    expect(b).toEqual(createCredentialSmsPanelTemplate(opts))
    expect(obj(opts.fieldMapping).username).toBe('uKey')
    expect(opts.countDownVar).toBe('otpCooldownSec')

    const shellA = createLoginShellTemplate({ variant: 'center', panel: customPanel })
    ;(arr(findSlot(shellA).body)[0] as Rec)['className'] = 'changed-by-caller'
    expect(obj(customPanel).className).toBeUndefined()
  })

  it('账号密码与短信面板：URL/字段映射/词包/协议勾选/发码 URL 与 countDown 变量名全参数化', () => {
    const opts: CredentialSmsPanelOptions = {
      urls: {
        password: '/gateway/pair-login',
        sms: '/gateway/otp-login',
        sendCode: 'https://auth.example.net/gateway/otp-send',
      },
      passwordMethod: 'put',
      smsMethod: 'post',
      sendCodeMethod: 'post',
      fieldMapping: {
        username: 'principalName',
        password: 'credentialText',
        phone: 'mobileNumber',
        smsCode: 'verifyDigits',
      },
      formFieldNames: {
        username: 'localUser',
        password: 'localPass',
        phone: 'localMobile',
        smsCode: 'localCode',
        agreement: 'localConsent',
      },
      labels: {
        modePassword: '工号口令',
        modeSms: '短信码',
        username: '工号标签',
        password: '口令标签',
        phone: '号码标签',
        smsCode: '短码标签',
        sendCode: '发短码',
        submitPassword: '口令登录钮',
        submitSms: '短码登录钮',
        agreement: '协议兜底文案',
      },
      agreement: { show: true, required: true, targetField: 'consentGiven' },
      modeStateField: 'channelStateKey',
      initialMode: 'sms',
      countDownVar: 'cooldown.flowSeconds',
      countDownTpl: '${timeLeft}秒后重试',
    }
    const panel = createCredentialSmsPanelTemplate(opts)
    const dump = JSON.stringify(panel)

    // 外层 Scope 内存 data 状态键名参数化
    expect(panel.type).toBe('page')
    expect(panel.data).toEqual({ channelStateKey: 'sms' })
    expect(dump).not.toContain('authMode')
    expect(dump).not.toContain('localStorage')
    expect(dump).not.toContain('persistData')

    // 模式切换按钮写外层内存字段
    const setButtons = findAll(panel, (n) => n.type === 'button' && n.actionType === 'setValue')
    expect(setButtons).toHaveLength(2)
    expect(setButtons.map((b) => obj(b.args).value)).toEqual([
      { channelStateKey: 'password' },
      { channelStateKey: 'sms' },
    ])

    // 条件容器 visibleOn 绑定参数化状态键
    const paneContainers = findAll(
      panel,
      (n) => n.type === 'container' && typeof n.visibleOn === 'string' && n.visibleOn.includes('channelStateKey'),
    )
    expect(paneContainers.map((n) => n.visibleOn)).toEqual([
      "channelStateKey === 'password'",
      "channelStateKey === 'sms'",
    ])

    // 密码表单：api URL、method、字段映射与 label 全来自参数
    const pwdForm = findNode(panel, (n) => n.type === 'form' && obj(n.api).url === '/gateway/pair-login')
    expect(pwdForm).toBeTruthy()
    expect(obj(pwdForm!.api).method).toBe('put')
    expect(obj(pwdForm!.api).data).toEqual({
      principalName: '${localUser}',
      credentialText: '${localPass}',
      consentGiven: '${localConsent}',
    })
    expect(findNode(pwdForm, (n) => n.name === 'localUser')?.label).toBe('工号标签')
    expect(findNode(pwdForm, (n) => n.name === 'localPass')?.type).toBe('input-password')
    expect(findNode(pwdForm, (n) => n.name === 'localPass')?.label).toBe('口令标签')
    expect(findNode(pwdForm, (n) => n.type === 'submit')?.label).toBe('口令登录钮')

    // 短信表单：api.data 白名单只含映射后的目标键
    const smsForm = findNode(panel, (n) => n.type === 'form' && obj(n.api).url === '/gateway/otp-login')
    expect(smsForm).toBeTruthy()
    expect(obj(smsForm!.api).data).toEqual({
      mobileNumber: '${localMobile}',
      verifyDigits: '${localCode}',
      consentGiven: '${localConsent}',
    })
    expect(Object.keys(obj(obj(smsForm!.api).data)).sort()).toEqual(
      ['consentGiven', 'mobileNumber', 'verifyDigits'].sort(),
    )
    expect(findNode(smsForm, (n) => n.name === 'localMobile')?.label).toBe('号码标签')
    expect(findNode(smsForm, (n) => n.name === 'localCode')?.label).toBe('短码标签')
    expect(findNode(smsForm, (n) => n.type === 'submit')?.label).toBe('短码登录钮')

    // 协议复选框展示文案来自 labels.agreement（未单独传 agreement.label 时），并带 true 值约束
    const agreeItem = findNode(smsForm, (n) => n.type === 'checkbox' && n.name === 'localConsent')
    expect(agreeItem?.option).toBe('协议兜底文案')
    expect(agreeItem?.required).toBe(true)

    // 发码按钮：URL/method/字段映射/countDown 模板插值全参数化，不夹带无关字段
    const sendBtn = findNode(smsForm, (n) => n.actionType === 'ajax')
    expect(sendBtn).toBeTruthy()
    expect(obj(sendBtn!.api).url).toBe('https://auth.example.net/gateway/otp-send')
    expect(obj(sendBtn!.api).data).toEqual({ mobileNumber: '${localMobile}' })
    expect(sendBtn!.countDown).toBe('${cooldown.flowSeconds}')
    expect(sendBtn!.countDownTpl).toBe('${timeLeft}秒后重试')
    expect(sendBtn!.label).toBe('发短码')
  })

  it('账号密码面板可配置输入框占位、前缀、记住账号和忘记密码，记住项不进请求体', () => {
    const panel = createCredentialSmsPanelTemplate({
      ...basePanelOptions(),
      fields: {
        username: { placeholder: '手机号 / 工号', prefix: '账' },
        password: { placeholder: '请输入登录密码' },
      },
      remember: { show: true, label: '记住账号' },
      forgot: { show: true, label: '忘记密码', url: '/recover' },
    })
    const pwdForm = findNode(panel, (n) => n.type === 'form' && obj(n.api).url === '/api/acct/verify-pair')
    expect(findNode(pwdForm, (n) => n.name === 'username')).toMatchObject({
      placeholder: '手机号 / 工号',
      prefix: '账',
    })
    expect(findNode(pwdForm, (n) => n.name === 'password')?.placeholder).toBe('请输入登录密码')
    expect(findNode(pwdForm, (n) => n.type === 'checkbox' && n.name === 'rememberMe')?.option).toBe('记住账号')
    expect(obj(obj(pwdForm!.api).data)).not.toHaveProperty('rememberMe')
    expect(JSON.stringify(panel)).not.toContain('localStorage')
    expect(findNode(pwdForm, (n) => n.actionType === 'url' && n.url === '/recover')?.label).toBe('忘记密码')
  })

  it('左右分栏骨架可改品牌位置、左侧样式类和右侧卡片外观', () => {
    const shell = createLoginShellTemplate({
      variant: 'split',
      panel: { type: 'tpl', tpl: '槽位' },
      logo: '/logo.svg',
      systemName: '企业控制台',
      brandTitle: '统一入口',
      brandStyle: 'accent',
      brandClassName: 'demo-brand',
      brandFeatures: [{ title: '采集', description: '自动分片', mark: '采' }],
      brandFooter: '企业控制台',
      splitRatio: 55,
      cardChrome: 'plain',
    })
    expect(String(shell.className)).toContain('vamis-login-shell--brand-accent')
    expect((shell.style as Rec)['--login-split-left']).toBe('55%')
    const brand = findNode(shell, (n) => String(n.className || '').includes('vamis-login-shell__brand'))
    expect(String(brand?.className || '')).toContain('demo-brand')
    expect(JSON.stringify(brand)).toContain('企业控制台')
    expect(JSON.stringify(brand)).toContain('采集')
    expect(JSON.stringify(brand)).toContain('自动分片')
    const card = findNode(shell, (n) => String(n.className || '').includes('vamis-login-shell__card'))
    expect(String(card?.className || '')).toContain('is-plain')
    expect(findNode(card, (n) => n.type === 'image')).toBeUndefined()
    expect(() => createLoginShellTemplate({
      variant: 'split', panel: { type: 'tpl', tpl: '槽位' }, brandStyle: 'photo' as never,
    })).toThrow(ProCompileError)
  })

  it('协议勾选开关关闭（默认与显式 show:false）时不生成复选框也不往提交体写协议字段', () => {
    for (const panel of [
      createCredentialSmsPanelTemplate(basePanelOptions()),
      createCredentialSmsPanelTemplate({
        ...basePanelOptions(),
        agreement: { show: false, label: '不应出现的协议文案', targetField: 'agreeFlag' },
      }),
    ]) {
      const dump = JSON.stringify(panel)
      expect(findAll(panel, (n) => n.type === 'checkbox')).toHaveLength(0)
      expect(dump).not.toContain('不应出现的协议文案')
      for (const form of findAll(panel, (n) => n.type === 'form')) {
        expect('agreeFlag' in obj(obj(form.api).data)).toBe(false)
      }
    }
  })

  it('URL 安全校验与非法参数拒绝：脚本/协议相对/凭据 URL/控制字符/空串抛 ProCompileError(INVALID_FIELDS)', () => {
    const badUrls = [
      '',
      '   ',
      ' /api/lead-space',
      '/api/trail-space ',
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'data:text/plain;base64,AAAA',
      'vbscript:msgbox(1)',
      '//evil.example.com/api',
      'http://user:pass@example.com/api',
      'https://user@example.com/api',
      '/api/with space',
      '/api/line\nbreak',
      '\\\\evil\\path',
    ]
    for (const bad of badUrls) {
      for (const key of ['password', 'sms', 'sendCode'] as const) {
        const opts = basePanelOptions()
        opts.urls = { ...opts.urls, [key]: bad }
        let thrown: unknown
        try {
          createCredentialSmsPanelTemplate(opts)
        } catch (e) {
          thrown = e
        }
        expect(thrown, `url ${JSON.stringify(bad)} on ${key} should throw`).toBeInstanceOf(ProCompileError)
        expect((thrown as ProCompileError).code).toBe('INVALID_FIELDS')
      }
    }

    // 合法相对路径、带占位模板路径与 https 绝对地址通过
    expect(() =>
      createCredentialSmsPanelTemplate({
        ...basePanelOptions(),
        urls: {
          password: '/api/tenant/{tenantId}/login',
          sms: '/api/auth/${scene}/login',
          sendCode: 'https://auth.example.com/api/send?scene=otp',
        },
      }),
    ).not.toThrow()

    expect(() =>
      createCredentialSmsPanelTemplate({ ...basePanelOptions(), countDownVar: 'bad var;alert(1)' }),
    ).toThrow(ProCompileError)
    expect(() =>
      createCredentialSmsPanelTemplate({ ...basePanelOptions(), modeStateField: 'x && evil' }),
    ).toThrow(ProCompileError)
    expect(() =>
      createCredentialSmsPanelTemplate({ ...basePanelOptions(), initialMode: 'weird' as never }),
    ).toThrow(ProCompileError)

    expect(() => createLoginShellTemplate({ variant: 'weird' as never, panel: { type: 'tpl' } })).toThrow(
      ProCompileError,
    )
    expect(() =>
      createLoginShellTemplate({ variant: 'center', panel: {} as never }),
    ).toThrow(ProCompileError)
    expect(() => createLoginShellTemplate({ variant: 'center' })).toThrow(ProCompileError)
    expect(() =>
      createLoginShellTemplate({
        variant: 'center',
        panel: { type: 'tpl' },
        panelOptions: basePanelOptions(),
      }),
    ).toThrow(ProCompileError)
    // 自定义面板片段不允许夹带函数
    expect(() =>
      createLoginShellTemplate({
        variant: 'center',
        panel: { type: 'custom', onClick: () => 1 } as never,
      }),
    ).toThrow(ProCompileError)
  })

  it('源码静态守护：模板源码零特定后端字段/路径、零厂商算法分支、零原生网络/存储/随机数/硬编码色值', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const presetsDir = resolve(here, '../src/presets')
    const files = readdirSync(presetsDir).filter((f) => f.endsWith('.ts'))
    expect(files.length).toBeGreaterThanOrEqual(1)
    expect(files).toContain('auth-login.ts')
    for (const file of files) {
      const text = readFileSync(resolve(presetsDir, file), 'utf8')
      expect(text, file).not.toMatch(/\/passport/i)
      expect(text, file).not.toMatch(/ckey/i)
      expect(text, file).not.toMatch(/enable/i)
      expect(text, file).not.toMatch(/\brsa\b/i)
      expect(text, file).not.toMatch(/\bsm2\b/i)
      expect(text, file).not.toMatch(/if\s*\([^)]*(?:protocol|vendor)\s*===/i)
      expect(text, file).not.toMatch(/new Function|eval\s*\(/)
      expect(text, file).not.toMatch(/\bfetch\s*\(/)
      expect(text, file).not.toMatch(/localStorage|sessionStorage/)
      expect(text, file).not.toMatch(/Math\.random|Date\.now|new Date\s*\(/)
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
      expect(text, file).not.toContain('bg-white')
      expect(text, file).not.toContain('text-black')
      expect(text, file).not.toMatch(/<style/)
      expect(text, file).not.toMatch(/\.vue['"]/)
      // 核心包只允许 import type（静态边界测试同样约束）
      const withoutTypeImport = text.replace(/import type\s*\{[^}]*\}\s*from\s*['"]@maxid-open\/vamis-core['"]/g, '')
      expect(withoutTypeImport, file).not.toContain('@maxid-open/vamis-core')
    }
  })
})
