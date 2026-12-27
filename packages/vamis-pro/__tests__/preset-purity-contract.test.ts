import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as pro from '../src'

type Rec = Record<string, unknown>
type BuildFn = (...args: never[]) => unknown

interface ContractCase {
  label: string
  exportName: string
  args: unknown[]
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}

function collectRefs(root: unknown, into = new Set<object>()): Set<object> {
  if (!root || typeof root !== 'object') return into
  if (into.has(root)) return into
  into.add(root)
  if (Array.isArray(root)) {
    for (let i = 0; i < root.length; i++) collectRefs(root[i], into)
  } else {
    for (const key of Object.keys(root)) collectRefs((root as Rec)[key], into)
  }
  return into
}

const samplePanel = {
  type: 'container',
  className: 'custom-panel-x',
  body: [{ type: 'input-text', name: 'customInput', label: '自定义输入' }],
}

const sampleCredentialOptions = {
  urls: {
    password: '/api/pure/pwd-login',
    sms: '/api/pure/sms-login',
    sendCode: '/api/pure/sms-send',
  },
  fieldMapping: { username: 'loginId', password: 'loginPwd', phone: 'phoneNum', smsCode: 'otpNum' },
  labels: { username: '账号A', phone: '手机号B', sendCode: '发码C' },
  agreement: { show: true, required: true, targetField: 'agreed' },
  modeStateField: 'authChannel',
  initialMode: 'password' as const,
  countDownVar: 'cooldownSec',
  countDownTpl: '${timeLeft}秒',
}

const sampleMultiStepOptions = {
  stateField: 'flowStage',
  hostName: 'pureFlowHost',
  initialStep: 'first',
  initialData: { extraAllowed: true, ticketHint: '纯内存提示' },
  steps: [
    { value: 'first', panel: samplePanel },
    {
      value: 'second',
      visibleOn: 'extraAllowed === true',
      panel: { type: 'form', wrapWithPanel: false, body: [{ type: 'input-password', name: 'secField' }] },
    },
  ],
}

const sampleProfileOptions = {
  profile: {
    url: '/api/pure/profile-save',
    initUrl: '/api/pure/profile-get',
    method: 'put' as const,
    fieldMapping: { displayName: 'nick' },
    fields: [
      { name: 'displayName', label: '显示名', required: true },
      { name: 'bio', label: '简介', inputType: 'textarea' as const },
    ],
  },
  password: {
    url: '/api/pure/password-update',
    fieldMapping: { oldPassword: 'oPwd', newPassword: 'nPwd', confirmPassword: 'cPwd' },
    onSuccessRelogin: { logoutUrl: '/api/pure/logout', loginUrl: '/index.html#/pure-login' },
  },
}

const CASES: ContractCase[] = []
for (const variant of ['center', 'split', 'background'] as const) {
  CASES.push({ label: `shell-${variant}-panel`, exportName: 'createLoginShellTemplate', args: [{ variant, panel: samplePanel, title: `标题-${variant}` }] })
  CASES.push({ label: `shell-${variant}-panelOptions`, exportName: 'createLoginShellTemplate', args: [{ variant, panelOptions: sampleCredentialOptions }] })
}
CASES.push(
  { label: 'credential-form-password-minimal', exportName: 'createCredentialForm', args: [{}, { mode: 'password', submit: { url: '/p' } }] },
  { label: 'credential-form-password-rich', exportName: 'createCredentialForm', args: [sampleCredentialOptions, { mode: 'password', submit: { operation: 'auth.login' } }] },
  { label: 'credential-form-sms-default', exportName: 'createCredentialForm', args: [{ agreement: { show: true, required: false } }, { mode: 'sms', submit: { url: '/s' }, sendCode: { url: '/c' }, requirePhone: true, countDownVar: 'cooldown' }] },
  { label: 'credential-sms-default', exportName: 'createCredentialSmsPanelTemplate', args: [{ urls: { password: '/p', sms: '/s', sendCode: '/c' }, countDownVar: 'sec' }] },
  { label: 'credential-sms-rich', exportName: 'createCredentialSmsPanelTemplate', args: [sampleCredentialOptions] },
  { label: 'multistep-rich', exportName: 'createMultiStepPanelTemplate', args: [sampleMultiStepOptions] },
  { label: 'multistep-default', exportName: 'createMultiStepPanelTemplate', args: [{ steps: [{ value: 'only', panel: { type: 'tpl', tpl: '唯一步骤' } }] }] },
  { label: 'step-transition-custom', exportName: 'createStepTransitionAction', args: [{ stateField: 'flowStage', step: 'second', target: 'pureFlowHost' }] },
  { label: 'step-transition-default', exportName: 'createStepTransitionAction', args: [{ stateField: 'flowStep', step: 'next' }] },
  {
    label: 'logout-seq-default',
    exportName: 'createPasswordChangeLogoutSequence',
    args: [{ logoutUrl: '/auth/logout', loginUrl: '/auth/login' }],
  },
  {
    label: 'logout-seq-strict-data',
    exportName: 'createPasswordChangeLogoutSequence',
    args: [{ logoutUrl: 'https://sso.example.com/out', loginUrl: '/index.html#/login?from=pwd', logoutMethod: 'get', logoutData: { reason: '${reasonCode}' }, continueOnLogoutError: false }],
  },
  { label: 'social-buttons-list', exportName: 'createSocialSsoButtonFragment', args: [[{ label: '身份源甲', url: 'https://idp-a.example.org/auth' }, { label: '身份源乙', icon: 'fa fa-link', url: '/sso/b' }], { level: 'primary', block: true }] },
  { label: 'social-buttons-empty', exportName: 'createSocialSsoButtonFragment', args: [[]] },
  { label: 'profile-rich', exportName: 'createProfilePageTemplate', args: [sampleProfileOptions] },
  { label: 'profile-minimal', exportName: 'createProfilePageTemplate', args: [{ profile: { url: '/prof' }, password: { url: '/pwd' } }] },
  { label: 'exception-403', exportName: 'createExceptionPageTemplate', args: [{ kind: '403', homeUrl: '/home' }] },
  { label: 'exception-404', exportName: 'createExceptionPageTemplate', args: [{ kind: '404', showBack: false }] },
  { label: 'exception-500', exportName: 'createExceptionPageTemplate', args: [{ kind: '500', title: '自定义服务异常标题' }] },
  { label: 'result-success', exportName: 'createResultTemplate', args: [{ kind: 'success', description: '已完成', actions: [{ label: '查看', url: '/view/1', primary: true }] }] },
  { label: 'result-error', exportName: 'createResultTemplate', args: [{ kind: 'error' }] },
  { label: 'result-warning', exportName: 'createResultTemplate', args: [{ kind: 'warning' }] },
  { label: 'result-info', exportName: 'createResultTemplate', args: [{ kind: 'info' }] },
)

describe('§9.6.2 第 5 项：所有预置模板纯函数总契约（跨全部导出汇总核对）', () => {
  it('覆盖完备性：src/presets 全部 export function 与本契约表、包根导出三者严格一一对应（当前 10 个）', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const presetsDir = resolve(here, '../src/presets')
    expect(presetsDir.endsWith('presets')).toBe(true)
    // 以包根 index.ts 实际从 './presets/*' 模块导出的全部值导出（排除 type）作为「所有模板导出」精确集合
    const indexText = readFileSync(resolve(here, '../src/index.ts'), 'utf8')
    const discovered = new Set<string>()
    for (const m of indexText.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]\.\/presets\/[^'"]+['"]/g)) {
      for (const part of m[1]!.split(',')) {
        const trimmed = part.trim()
        if (!trimmed || trimmed.startsWith('type ')) continue
        const exportedName = trimmed.split(/\s+as\s+/).pop()!.trim()
        discovered.add(exportedName)
      }
    }
    const expected = [
      'createCredentialForm',
      'createCredentialSmsPanelTemplate',
      'createExceptionPageTemplate',
      'createLoginShellTemplate',
      'createMultiStepPanelTemplate',
      'createPasswordChangeLogoutSequence',
      'createProfilePageTemplate',
      'createResultTemplate',
      'createSocialSsoButtonFragment',
      'createStepTransitionAction',
    ].sort()
    expect([...discovered].sort()).toEqual(expected)

    const covered = [...new Set(CASES.map((c) => c.exportName))].sort()
    expect(covered).toEqual(expected)
    for (const name of expected) {
      expect(typeof (pro as Record<string, unknown>)[name], `root export ${name}`).toBe('function')
    }
    // 内部 shared.ts 校验辅助函数不对外泄漏到包根
    for (const internal of ['fail', 'isPlainObject', 'assertSafeUrl', 'clonePlainJson']) {
      expect(internal in pro, `internal helper ${internal} must not be root-exported`).toBe(false)
    }
  })

  it.each(CASES.map((c) => [c.label, c] as const))(
    '纯 JSON 与确定性语义：%s（冻结入参、同参同输出、无 undefined 键/函数/非纯对象原型、JSON 往返恒等）',
    (_label, c) => {
      const fn = (pro as unknown as Record<string, BuildFn>)[c.exportName]!
      const frozenArgs = deepFreeze(c.args)
      const out1 = fn(...(frozenArgs as never[]))
      const out2 = fn(...(frozenArgs as never[]))
      expect(out1).toEqual(out2)
      expect(JSON.stringify(out1)).toBe(JSON.stringify(out2))

      // JSON.stringify -> JSON.parse 后深等（含键集合严格一致，无 undefined 被静默丢弃）
      const roundTripped = JSON.parse(JSON.stringify(out1)) as unknown
      expect(roundTripped).toEqual(out1)
      expect(JSON.stringify(roundTripped)).toBe(JSON.stringify(out1))

      const stack: unknown[] = [out1]
      while (stack.length) {
        const cur = stack.pop()
        if (cur === null || typeof cur !== 'object') {
          expect(['function', 'symbol', 'bigint', 'undefined']).not.toContain(typeof cur)
          continue
        }
        if (Array.isArray(cur)) {
          for (let i = 0; i < cur.length; i++) {
            expect(cur[i], 'array hole/undefined element').not.toBeUndefined()
            stack.push(cur[i])
          }
          continue
        }
        const proto = Object.getPrototypeOf(cur)
        expect(proto === Object.prototype || proto === null, 'only plain JSON objects allowed').toBe(true)
        for (const k of Object.keys(cur)) {
          expect((cur as Rec)[k], `key ${k} must not be undefined`).not.toBeUndefined()
          stack.push((cur as Rec)[k])
        }
      }

      const serialized = JSON.stringify(out1)
      expect(serialized).not.toContain('<script')
      expect(serialized).not.toContain('javascript:')
    },
  )

  it.each(CASES.map((c) => [c.label, c] as const))(
    '深拷贝不共享任何可变引用：%s（两次输出对象引用交集为 0，且与入参对象引用交集为 0，改输出不污染下次结果）',
    (_label, c) => {
      const fn = (pro as unknown as Record<string, BuildFn>)[c.exportName]!
      const inputArgs = deepFreeze(structuredClone(c.args))
      const inputRefs = collectRefs(inputArgs)
      const outA = fn(...(inputArgs as never[]))
      const outB = fn(...(inputArgs as never[]))

      const refsA = collectRefs(outA)
      const refsB = collectRefs(outB)
      const sharedAcrossCalls: object[] = []
      for (const r of refsB) if (refsA.has(r)) sharedAcrossCalls.push(r)
      expect(sharedAcrossCalls, 'objects shared between two calls').toHaveLength(0)

      const sharedWithInput: object[] = []
      for (const r of refsA) if (inputRefs.has(r)) sharedWithInput.push(r)
      expect(sharedWithInput, 'mutable objects shared with input arguments').toHaveLength(0)

      // 深度篡改 outA 的所有字符串属性后，outB 与重新调用结果完全不变
      const mutateStrings = (node: unknown): void => {
        if (!node || typeof node !== 'object') return
        if (Array.isArray(node)) {
          for (let i = 0; i < node.length; i++) {
            if (typeof node[i] === 'string') node[i] = '__MUTATED__'
            else mutateStrings(node[i])
          }
          return
        }
        const rec = node as Rec
        for (const k of Object.keys(rec)) {
          if (typeof rec[k] === 'string') rec[k] = '__MUTATED__'
          else mutateStrings(rec[k])
        }
      }
      const outBBefore = JSON.stringify(outB)
      mutateStrings(outA)
      expect(JSON.stringify(outB)).toBe(outBBefore)
      expect(JSON.stringify(fn(...(inputArgs as never[])))).toBe(outBBefore)
    },
  )

  it('预设模板源码零字符串脚本编译与零随机数/时钟源（支撑无脚本/无随机 ID 契约）', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const presetsDir = resolve(here, '../src/presets')
    for (const file of readdirSync(presetsDir).filter((f) => f.endsWith('.ts'))) {
      const text = readFileSync(resolve(presetsDir, file), 'utf8')
      expect(text, file).not.toMatch(/new Function|eval\s*\(/)
      expect(text, file).not.toMatch(/Math\.random|crypto\.randomUUID|Date\.now|new Date\s*\(|performance\.now/)
    }
  })

  it('校验器自证（非空金丝雀）：浅拷贝函数确实会被本测试的引用交集断言抓住', () => {
    const sharedInner = { nested: { a: 1 } }
    const shallow = () => ({ wrap: sharedInner })
    const outA = shallow()
    const outB = shallow()
    const refsA = collectRefs(outA)
    const shared: object[] = []
    for (const r of collectRefs(outB)) if (refsA.has(r)) shared.push(r)
    expect(shared.length).toBeGreaterThan(0)
  })
})
