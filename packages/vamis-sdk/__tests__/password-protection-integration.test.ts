import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, type ApiObject, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import selfSourceText from './password-protection-integration.test.ts?raw'
import { embed, type EmbedEnv } from '../src/embed'
import { createCredentialSmsPanelTemplate, createLoginShellTemplate } from '../../vamis-pro/src/presets/auth-login'
import { sm2Decrypt, sm2Encrypt } from '../../vamis-crypto/src/index'
import { base64ToBytes, bytesToBase64, utf8ToBytes } from '../../vamis-crypto/src/encoding'

type Fetcher = NonNullable<EmbedEnv['fetcher']>
type Rec = Record<string, unknown>

const mounted: Array<() => void> = []
let consoleDebugSpy: ReturnType<typeof vi.spyOn>
let consoleLogSpy: ReturnType<typeof vi.spyOn>
let consoleWarnSpy: ReturnType<typeof vi.spyOn>
let consoleErrorSpy: ReturnType<typeof vi.spyOn>

// 测试专用固定 SM2 密钥对：私钥只存在于后端 Mock 闭包中做解密对拍，绝不写进 Schema 或存储
const TEST_SM2_PUBLIC_KEY =
  '0425d3b74cb3eabc4c9c213531da6cbddb7ffcd496af87b9be56d92f5fce19d6a6cec4189a112a396ee77dab396da089134d197686fc3dd0630147578103337a98'
const TEST_SM2_PRIVATE_KEY =
  '0c9c4f83a1605f5fdc1a4a798636e78e7a019dd29e064ce2169b6b0210cdf6af'
const SM2_OPTS = { cipherMode: 'C1C3C2', encoding: 'base64' } as const

let rsaPair: CryptoKeyPair

beforeAll(async () => {
  // extractable: false 保证 RSA 私钥在测试环境中不可导出成任何字符串
  rsaPair = await crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    false,
    ['encrypt', 'decrypt'],
  )
})

afterEach(() => {
  while (mounted.length) mounted.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/index.html')
  localStorage.clear()
  vi.restoreAllMocks()
})

async function flush(rounds = 3) {
  const n = Math.max(1, Math.min(rounds, 6))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 4; j++) await nextTick()
    await new Promise((r) => setTimeout(r, 15))
  }
  for (let j = 0; j < 4; j++) await nextTick()
}

async function rsaEncryptBase64(plain: string, publicKey: CryptoKey): Promise<string> {
  const plainBytes = new Uint8Array(utf8ToBytes(plain))
  const ct = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, plainBytes.buffer)
  return bytesToBase64(new Uint8Array(ct))
}

async function rsaDecryptBase64(cipherB64: string, privateKey: CryptoKey): Promise<string> {
  const bytes = base64ToBytes(cipherB64)
  const buf = new Uint8Array(bytes.length)
  buf.set(bytes)
  const pt = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, buf.buffer)
  return new TextDecoder().decode(pt)
}

function installLeakSpies() {
  consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})
  consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
}

function dumpAllConsole(): string {
  return JSON.stringify([
    consoleDebugSpy?.mock.calls ?? [],
    consoleLogSpy?.mock.calls ?? [],
    consoleWarnSpy?.mock.calls ?? [],
    consoleErrorSpy?.mock.calls ?? [],
  ])
}

function mountRuntime(
  entry: 'vue' | 'sdk',
  rawSchema: unknown,
  envExtra: Record<string, unknown>,
) {
  const schemaText = JSON.stringify(rawSchema)
  const schema = JSON.parse(schemaText) as SchemaObject
  const host = document.createElement('div')
  document.body.appendChild(host)
  if (entry === 'sdk') {
    const handle = embed(host, schema, undefined, envExtra as never)
    const unmount = () => {
      handle.unmount()
      host.remove()
    }
    mounted.push(unmount)
    return { host, schemaText }
  }
  const app: App = createApp(
    defineComponent({
      setup() {
        return () =>
          h(
            VamisRoot,
            { schema, env: envExtra as never },
            { default: () => [h(OverlayHost), h(ToastHost)] },
          )
      },
    }),
  )
  app.use(createPinia())
  app.mount(host)
  const unmount = () => {
    app.unmount()
    host.remove()
  }
  mounted.push(unmount)
  return { host, schemaText }
}

async function typeInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  await nextTick()
}

function buttonByText(host: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === text,
  )
}

function assertNoRendererProblems(host: HTMLElement) {
  expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
  expect(host.querySelector('.vamis-renderer-error')).toBeNull()
}

function expectDiagMaskedPassword(diagList: unknown[]) {
  const masked = diagList.some((d) => {
    const detail = d && typeof d === 'object' ? (d as Rec).detail as Rec | undefined : undefined
    const api = detail && typeof detail === 'object' ? (detail.api as Rec | undefined) : undefined
    const data = api && typeof api === 'object' ? (api.data as Rec | undefined) : undefined
    return data && typeof data === 'object' && data.password === '[已脱敏]'
  })
  expect(masked, 'at least one default-sanitized api diagnostic should mask password field as [已脱敏]').toBe(true)
}

describe('§9.6.3 第 2 项：RSA 与国密 SM2 密码敏感保护模板级集成验收', () => {
  it('算法与模板边界纯检查：模板 Schema JSON 不含加密算法名或私钥，测试不裸包依赖 Pro 生成包', () => {
    const forbiddenPkg = ['@maxid-open', 'vamis-pro'].join('/')
    expect(selfSourceText).not.toContain(forbiddenPkg)

    const panel = createCredentialSmsPanelTemplate({
      urls: { password: '/tpl/plain-check', sms: '/tpl/sms', sendCode: '/tpl/send' },
      fieldMapping: { username: 'accountNo', password: 'password' },
      countDownVar: 'cd',
    })
    const text = JSON.stringify(panel)
    expect(text.toLowerCase()).not.toContain('sm2')
    expect(text.toLowerCase()).not.toContain('rsa')
    expect(text.toLowerCase()).not.toContain('encrypt')
    expect(text).not.toContain(TEST_SM2_PRIVATE_KEY)
  })

  it.each(['vue', 'sdk'] as const)(
    'B 请求拦截器 + RSA（%s 入口）：后端可解密、失败重试/改值重试总是加密最新原文不二次加密、诊断与 debug 日志无明文',
    async (entry) => {
      installLeakSpies()
      const targetUrl = '/sec-interceptor/rsa-login'
      const netBodies: Array<{ url: string; password: unknown; accountNo?: unknown }> = []
      const decryptedList: string[] = []
      let failNextCount = 1
      const diagnostics: unknown[] = []

      const fetcher: Fetcher = async (api: ApiObject) => {
        const url = String(api.url || '')
        const body = (api.data && typeof api.data === 'object' ? { ...(api.data as Rec) } : {}) as Rec
        netBodies.push({ url, password: body.password, accountNo: body.accountNo })
        if (url !== targetUrl) return { status: 0, msg: '', data: {} }

        let plain = ''
        try {
          plain = await rsaDecryptBase64(String(body.password || ''), rsaPair.privateKey)
        } catch {
          return { status: 4491, msg: 'RSA 密文无法解密', data: {} }
        }
        decryptedList.push(plain)
        if (failNextCount > 0) {
          failNextCount -= 1
          return { status: 4501, msg: '模拟业务校验未通过（测试注入）', data: {} }
        }
        return { status: 0, msg: '', data: { sessionOk: true } }
      }

      const interceptor = async (input: ApiObject) => {
        if (String(input.url || '') === targetUrl && input.data && typeof input.data === 'object' && typeof input.data.password === 'string') {
          const encrypted = await rsaEncryptBase64(input.data.password, rsaPair.publicKey)
          return { ...input, data: { ...(input.data as Rec), password: encrypted } }
        }
        return input
      }

      const panel = createCredentialSmsPanelTemplate({
        urls: { password: targetUrl, sms: '/sec-interceptor/unused-sms', sendCode: '/sec-interceptor/unused-send' },
        fieldMapping: { username: 'accountNo', password: 'password' },
        labels: { submitPassword: 'RSA拦截提交钮' },
        countDownVar: 'cdSec',
      })
      const shell = createLoginShellTemplate({ variant: 'center', panel })

      const { host, schemaText } = mountRuntime(entry, shell, {
        fetcher,
        apiRequestInterceptors: [interceptor],
        debug: true,
        onDiagnostic: (d: unknown) => diagnostics.push(d),
        notify: () => {},
      })
      expect(schemaText).not.toContain('rsaEncrypt')
      expect(schemaText.toLowerCase()).not.toContain('sm2')

      await vi.waitFor(() => expect(host.querySelector('input[name="password"]')).toBeTruthy(), { timeout: 3000 })
      assertNoRendererProblems(host)
      const pwdEl = host.querySelector('input[name="password"]') as HTMLInputElement
      const acctEl = host.querySelector('input[name="username"]') as HTMLInputElement

      await typeInput(acctEl, 'user.a')
      await typeInput(pwdEl, 'FirstSecret!123')
      buttonByText(host, 'RSA拦截提交钮')!.click()

      // 第一次后端已用私钥解出原文，但模拟返回业务失败；输入框原值不被密文覆盖
      await vi.waitFor(() => expect(decryptedList).toEqual(['FirstSecret!123']), { timeout: 3000 })
      expect(netBodies[0]!.password).toBeTypeOf('string')
      expect(String(netBodies[0]!.password)).not.toContain('FirstSecret!123')
      expect(pwdEl.value).toBe('FirstSecret!123')

      // 不改输入直接重试：全新密文、后端仍解出同一原口令（无二次加密），本次成功
      buttonByText(host, 'RSA拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toHaveLength(2), { timeout: 3000 })
      expect(decryptedList[1]).toBe('FirstSecret!123')
      expect(netBodies[1]!.password).not.toBe(netBodies[0]!.password) // 非确定性密文
      expect(pwdEl.value).toBe('FirstSecret!123')

      // 修改输入后连续两次提交（第一次注入失败、第二次成功）：两次都加密最新原文
      await typeInput(pwdEl, 'ChangedSecret!456')
      failNextCount = 1
      buttonByText(host, 'RSA拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toHaveLength(3), { timeout: 3000 })
      buttonByText(host, 'RSA拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toHaveLength(4), { timeout: 3000 })
      expect(decryptedList.slice(2)).toEqual(['ChangedSecret!456', 'ChangedSecret!456'])
      expect(netBodies[3]!.password).not.toBe(netBodies[2]!.password)

      // 默认脱敏口径：onDiagnostic 与诊断 console.debug/其它控制台输出均无明文；password 键被默认脱敏为 ***
      expectDiagMaskedPassword(diagnostics)
      const allDiag = JSON.stringify(diagnostics)
      const allConsole = dumpAllConsole()
      expect(allDiag).not.toContain('FirstSecret!123')
      expect(allDiag).not.toContain('ChangedSecret!456')
      expect(allConsole).not.toContain('FirstSecret!123')
      expect(allConsole).not.toContain('ChangedSecret!456')
      expect(consoleDebugSpy.mock.calls.length).toBeGreaterThan(0)
      expect(localStorage.getItem('password')).toBeNull()
    },
  )

  it.each(['vue', 'sdk'] as const)(
    'B 请求拦截器 + 国密 SM2（%s 入口）：SM2 C1C3C2 base64 密文后端 sm2Decrypt 还原、重试与改值不二次加密、脱敏无明文',
    async (entry) => {
      installLeakSpies()
      const targetUrl = '/sec-interceptor/sm2-login'
      const sentCiphers: string[] = []
      const decryptedList: string[] = []
      let failCount = 1
      const diagnostics: unknown[] = []

      const fetcher: Fetcher = async (api: ApiObject) => {
        const url = String(api.url || '')
        const body = (api.data && typeof api.data === 'object' ? (api.data as Rec) : {}) as Rec
        if (url !== targetUrl) return { status: 0, msg: '', data: {} }
        const ct = String(body.password || '')
        sentCiphers.push(ct)
        let plain = ''
        try {
          plain = sm2Decrypt(ct, TEST_SM2_PRIVATE_KEY, SM2_OPTS)
        } catch {
          return { status: 4402, msg: 'SM2 密文解密失败', data: {} }
        }
        decryptedList.push(plain)
        if (failCount > 0) {
          failCount -= 1
          return { status: 4801, msg: '模拟国密网关业务失败', data: {} }
        }
        return { status: 0, msg: '', data: { sm2SessionOk: true } }
      }

      // 同时验证非目标字段（非 password）不会被误加密：拦截器只处理目标 URL 的 password 键
      const interceptor = async (input: ApiObject) => {
        if (String(input.url || '') !== targetUrl) return input
        const data = input.data && typeof input.data === 'object' ? (input.data as Rec) : undefined
        if (!data || typeof data.password !== 'string' || !data.password) return input
        const cipher = sm2Encrypt(data.password, TEST_SM2_PUBLIC_KEY, SM2_OPTS)
        return { ...input, data: { ...data, password: cipher } }
      }

      const panel = createCredentialSmsPanelTemplate({
        urls: { password: targetUrl, sms: '/sec-interceptor/sm2-sms', sendCode: '/sec-interceptor/sm2-send' },
        fieldMapping: { username: 'phoneAccount', password: 'password' },
        labels: { submitPassword: 'SM2拦截提交钮' },
        countDownVar: 'cdSec',
      })
      const shell = createLoginShellTemplate({ variant: 'split', panel })

      const { host, schemaText } = mountRuntime(entry, shell, {
        fetcher,
        apiRequestInterceptors: [interceptor],
        debug: true,
        onDiagnostic: (d: unknown) => diagnostics.push(d),
        notify: () => {},
      })
      await vi.waitFor(() => expect(host.querySelector('input[name="password"]')).toBeTruthy(), { timeout: 3000 })
      const pwdEl = host.querySelector('input[name="password"]') as HTMLInputElement

      await typeInput(host.querySelector('input[name="username"]') as HTMLInputElement, '13800139000')
      await typeInput(pwdEl, 'Sm2Secret!789')
      buttonByText(host, 'SM2拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toEqual(['Sm2Secret!789']), { timeout: 3000 })
      expect(sentCiphers[0]).not.toContain('Sm2Secret!789')
      expect(pwdEl.value).toBe('Sm2Secret!789') // 输入框明文原值保留

      // 失败重试：新密文、解出同一原口令
      buttonByText(host, 'SM2拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toEqual(['Sm2Secret!789', 'Sm2Secret!789']), { timeout: 3000 })
      expect(sentCiphers[1]).not.toBe(sentCiphers[0])

      // 修改输入再提交两次
      await typeInput(pwdEl, 'NewSm2Value!001')
      failCount = 1
      buttonByText(host, 'SM2拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toHaveLength(3), { timeout: 3000 })
      buttonByText(host, 'SM2拦截提交钮')!.click()
      await vi.waitFor(() => expect(decryptedList).toHaveLength(4), { timeout: 3000 })
      expect(decryptedList.slice(2)).toEqual(['NewSm2Value!001', 'NewSm2Value!001'])

      expectDiagMaskedPassword(diagnostics)
      expect(JSON.stringify(diagnostics)).not.toContain('Sm2Secret!789')
      expect(JSON.stringify(diagnostics)).not.toContain('NewSm2Value!001')
      expect(dumpAllConsole()).not.toContain('Sm2Secret!789')
      expect(dumpAllConsole()).not.toContain('NewSm2Value!001')
      expect(schemaText).not.toContain(TEST_SM2_PRIVATE_KEY)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    'A invoke 纯算法 handler + 国密 SM2（%s 入口）：后端预检动态下发公钥与 nonce 参与加密，改值后重试加密最新原文且不落私钥',
    async (entry) => {
      installLeakSpies()
      const issuedNonce = 'NONCE-778899'
      const decryptedPairs: Array<{ nonce: string; secret: string }> = []
      const sentCiphers: string[] = []
      let failNext = 1
      const diagnostics: unknown[] = []
      let bootstrapCalls = 0

      const fetcher: Fetcher = async (api: ApiObject) => {
        const url = String(api.url || '')
        if (url === '/sm2-chain/bootstrap') {
          bootstrapCalls += 1
          return {
            status: 0,
            msg: '',
            data: { flowNonce: issuedNonce, sm2ServerPubKey: TEST_SM2_PUBLIC_KEY },
          }
        }
        if (url !== '/sm2-chain/login') return { status: 0, msg: '', data: {} }

        const body = (api.data || {}) as Rec
        const ct = String(body.password || '')
        sentCiphers.push(ct)
        let plain = ''
        try {
          plain = sm2Decrypt(ct, TEST_SM2_PRIVATE_KEY, SM2_OPTS)
        } catch {
          return { status: 4601, msg: 'SM2 解密失败', data: {} }
        }
        const sep = plain.indexOf('::')
        const nonceInCipher = sep >= 0 ? plain.slice(0, sep) : ''
        const secretInCipher = sep >= 0 ? plain.slice(sep + 2) : ''
        if (nonceInCipher !== issuedNonce || nonceInCipher !== body.nonce) {
          return { status: 4602, msg: 'nonce 防重放参数不匹配', data: {} }
        }
        decryptedPairs.push({ nonce: nonceInCipher, secret: secretInCipher })
        if (failNext > 0) {
          failNext -= 1
          return { status: 4603, msg: '模拟首次换证未通过', data: {} }
        }
        return { status: 0, msg: '', data: { loginPassed: true } }
      }

      // 实例级 actionHandlers 注册纯算法 handler：公钥/nonce 由 input 从页面数据域映射传入，无私钥
      const handlers = {
        'sm2-pwd-encrypt': async (input: PlainObject) => {
          const secret = String(input.secret || '')
          const nonce = String(input.nonce || '')
          const pub = String(input.pub || '')
          if (!secret || !nonce || !pub) throw new Error('加密参数不完整')
          return sm2Encrypt(`${nonce}::${secret}`, pub, SM2_OPTS)
        },
      }

      const innerPanel: SchemaObject = {
        type: 'page',
        initApi: { method: 'post', url: '/sm2-chain/bootstrap', dataType: 'json', data: {} },
        body: [
          { type: 'tpl', tpl: '预检公钥已下发:${flowNonce}' },
          { type: 'input-password', name: 'password', label: '链式加密口令' },
          {
            type: 'button',
            label: 'invoke加密并提交',
            actionType: 'sequence',
            children: [
              {
                actionType: 'invoke',
                handler: 'sm2-pwd-encrypt',
                input: {
                  secret: '${password}',
                  nonce: '${flowNonce}',
                  pub: '${sm2ServerPubKey}',
                },
                outputVar: 'sm2EncOut',
              },
              {
                actionType: 'ajax',
                api: {
                  method: 'post',
                  url: '/sm2-chain/login',
                  dataType: 'json',
                  data: {
                    nonce: '${flowNonce}',
                    password: '${sm2EncOut.value}',
                  },
                },
              },
            ],
          },
        ],
      }
      const shell = createLoginShellTemplate({ variant: 'background', panel: innerPanel })

      const { host, schemaText } = mountRuntime(entry, shell, {
        fetcher,
        actionHandlers: handlers,
        debug: true,
        onDiagnostic: (d: unknown) => diagnostics.push(d),
        notify: () => {},
      })
      // 私钥绝不进入 Schema JSON、URL 或 localStorage
      expect(schemaText).not.toContain(TEST_SM2_PRIVATE_KEY)

      await vi.waitFor(() => expect(host.textContent).toContain('预检公钥已下发:' + issuedNonce), { timeout: 3000 })
      assertNoRendererProblems(host)
      const pwdInput = host.querySelector('input[type="password"]') as HTMLInputElement
      await typeInput(pwdInput, 'DynamicSm2!111')

      // 第一次：invoke 用预检下发的公钥与 nonce 加密 -> ajax 提交，后端解密校验 nonce 后解出 'DynamicSm2!111'（随后注入业务失败）
      buttonByText(host, 'invoke加密并提交')!.click()
      await vi.waitFor(() => expect(decryptedPairs.length).toBe(1), { timeout: 3000 })
      expect(decryptedPairs[0]).toEqual({ nonce: issuedNonce, secret: 'DynamicSm2!111' })
      expect(pwdInput.value).toBe('DynamicSm2!111')
      // 首次失败短路（sequence 停止后续子动作），无额外后端成功副作用

      // 修改输入后再次点击：重新 invoke 加密最新原文，新密文可解出修改后的口令且 nonce 匹配
      await typeInput(pwdInput, 'DynamicSm2!222')
      buttonByText(host, 'invoke加密并提交')!.click()
      await vi.waitFor(() => expect(decryptedPairs.length).toBe(2), { timeout: 3000 })
      expect(decryptedPairs[1]).toEqual({ nonce: issuedNonce, secret: 'DynamicSm2!222' })
      expect(sentCiphers[0]).not.toBe(sentCiphers[1])
      expect(bootstrapCalls).toBe(1) // 预检未因重试重复拉取而换 nonce
      expect(pwdInput.value).toBe('DynamicSm2!222')

      expect(schemaText).not.toContain('DynamicSm2!111')
      expect(JSON.stringify(diagnostics)).not.toContain('DynamicSm2!111')
      expect(JSON.stringify(diagnostics)).not.toContain('DynamicSm2!222')
      expect(dumpAllConsole()).not.toContain('DynamicSm2!111')
      expect(dumpAllConsole()).not.toContain('DynamicSm2!222')
      expect(localStorage.getItem('password')).toBeNull()
      expect(window.location.href).not.toContain('DynamicSm2')
    },
  )

  it.each(['vue', 'sdk'] as const)(
    'A invoke + RSA 与 B 拦截器同实例防双重加密归属（%s 入口）：B 跳过 A 已处理接口，两条链路后端解一次均还原原口令',
    async (entry) => {
      installLeakSpies()
      const skipUrls = new Set(['/dual-mode/explicit-a'])
      const rsaUrlB = '/dual-mode/b-default'
      const seen: Array<{ url: string; cipher: string; plain: string }> = []
      const diagnostics: unknown[] = []

      // B 兜底拦截器：按宿主 skipUrls 显式跳过由 A 动作链自行加密的接口（规范 §10.3 防冲突归属原则）
      const interceptor = async (input: ApiObject) => {
        const url = String(input.url || '')
        const data = input.data && typeof input.data === 'object' ? (input.data as Rec) : undefined
        if (skipUrls.has(url) || !data || typeof data.password !== 'string') return input
        const ct = await rsaEncryptBase64(data.password, rsaPair.publicKey)
        return { ...input, data: { ...data, password: ct } }
      }

      const fetcher: Fetcher = async (api: ApiObject) => {
        const body = (api.data || {}) as Rec
        const ct = String(body.password || '')
        const plain = await rsaDecryptBase64(ct, rsaPair.privateKey)
        seen.push({ url: String(api.url || ''), cipher: ct, plain })
        return { status: 0, msg: '', data: { handled: true } }
      }

      const handlers = {
        'rsa-chain-pwd': async (input: PlainObject) => {
          return rsaEncryptBase64(String(input.text || ''), rsaPair.publicKey)
        },
      }

      // 左侧面板：A invoke 显式加密 -> ajax 发到 B 拦截器跳过名单 URL
      const explicitPanel: SchemaObject = {
        type: 'page',
        body: [
          { type: 'input-password', name: 'password', label: 'A链口令' },
          {
            type: 'button',
            label: 'A链提交',
            actionType: 'sequence',
            children: [
              {
                actionType: 'invoke',
                handler: 'rsa-chain-pwd',
                input: { text: '${password}' },
                outputVar: 'rsaEncA',
              },
              {
                actionType: 'ajax',
                api: {
                  method: 'post',
                  url: '/dual-mode/explicit-a',
                  dataType: 'json',
                  data: { password: '${rsaEncA.value}' },
                },
              },
            ],
          },
        ],
      }
      // 右侧：标准预置密码表单走普通提交，由 B 拦截器统一加密
      const standardForm = createCredentialSmsPanelTemplate({
        urls: { password: rsaUrlB, sms: '/dual-mode/unused', sendCode: '/dual-mode/unused-send' },
        fieldMapping: { username: 'unusedAcct', password: 'password' },
        labels: { submitPassword: 'B链提交' },
        countDownVar: 'cd',
      })

      const combined: SchemaObject = {
        type: 'page',
        body: [explicitPanel, standardForm],
      }
      const shell = createLoginShellTemplate({ variant: 'center', panel: combined })

      const { host } = mountRuntime(entry, shell, {
        fetcher,
        apiRequestInterceptors: [interceptor],
        actionHandlers: handlers,
        onDiagnostic: (d: unknown) => diagnostics.push(d),
        notify: () => {},
      })

      await vi.waitFor(() => expect(buttonByText(host, 'A链提交')).toBeTruthy(), { timeout: 3000 })
      assertNoRendererProblems(host)

      const allPwdInputs = host.querySelectorAll<HTMLInputElement>('input[type="password"]')
      expect(allPwdInputs.length).toBe(2)
      await typeInput(allPwdInputs[0]!, 'DualPlainOne!1')
      buttonByText(host, 'A链提交')!.click()
      await vi.waitFor(() => expect(seen.length).toBe(1), { timeout: 3000 })

      // B 侧表单：填账号与第二份 password input
      expect(allPwdInputs.length).toBe(2)
      await typeInput(host.querySelector('input[name="username"]') as HTMLInputElement, 'dual-acct')
      await typeInput(allPwdInputs[1]!, 'DualPlainTwo!2')
      buttonByText(host, 'B链提交')!.click()
      await vi.waitFor(() => expect(seen.length).toBe(2), { timeout: 3000 })

      const aReq = seen.find((x) => x.url === '/dual-mode/explicit-a')!
      const bReq = seen.find((x) => x.url === rsaUrlB)!
      expect(aReq).toBeTruthy()
      expect(bReq).toBeTruthy()
      // 后端只用私钥解一次即得到原始口令 -> 绝无二次加密（若 B 拦截器未跳过 A 的密文，解出来将是 base64 密文而非 'DualPlainOne!1'）
      expect(aReq.plain).toBe('DualPlainOne!1')
      expect(bReq.plain).toBe('DualPlainTwo!2')
      expect(aReq.cipher).not.toBe('DualPlainOne!1')
      expect(bReq.cipher).not.toBe('DualPlainTwo!2')

      expect(JSON.stringify(diagnostics)).not.toContain('DualPlainOne!1')
      expect(JSON.stringify(diagnostics)).not.toContain('DualPlainTwo!2')
      expect(dumpAllConsole()).not.toContain('DualPlainOne!1')
      expect(dumpAllConsole()).not.toContain('DualPlainTwo!2')
    },
  )
})
