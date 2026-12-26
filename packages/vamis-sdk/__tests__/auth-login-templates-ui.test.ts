import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, type ApiObject, type SchemaObject } from '@maxid-open/vamis-core'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import selfSourceText from './auth-login-templates-ui.test.ts?raw'
import { embed, type EmbedEnv } from '../src/embed'
import {
  createCredentialSmsPanelTemplate,
  createLoginShellTemplate,
  type CredentialSmsPanelOptions,
} from '../../vamis-pro/src/presets/auth-login'

type Rec = Record<string, unknown>
type Fetcher = NonNullable<EmbedEnv['fetcher']>

const mounted: Array<() => void> = []
const origHref = window.location.href

afterEach(() => {
  while (mounted.length) mounted.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origHref)
  vi.restoreAllMocks()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 0))
  for (let i = 0; i < 4; i++) await nextTick()
}

function roundTrip(schema: SchemaObject): SchemaObject {
  return JSON.parse(JSON.stringify(schema)) as SchemaObject
}

function mountRuntime(
  entry: 'vue' | 'sdk',
  schema: SchemaObject,
  fetcher: Fetcher,
  notify: (type: string, msg: string) => void = () => {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  if (entry === 'sdk') {
    const handle = embed(host, schema, undefined, { fetcher, notify })
    const unmount = () => {
      handle.unmount()
      host.remove()
    }
    mounted.push(unmount)
    return host
  }
  const app: App = createApp(
    defineComponent({
      setup() {
        return () =>
          h(
            VamisRoot,
            { schema, env: { fetcher, notify } },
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
  return host
}

async function typeInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

function buttonByText(host: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === text,
  )
}

function checkboxByOptionText(host: HTMLElement, text: string): HTMLInputElement | undefined {
  const label = [...host.querySelectorAll<HTMLLabelElement>('label')].find((l) =>
    l.textContent?.includes(text),
  )
  return label?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? undefined
}

const fetchCallsTo = (fetcher: { mock: { calls: unknown[][] } }, url: string) =>
  fetcher.mock.calls.filter((c) => String(((c[0] as ApiObject | undefined)?.url) || '') === url)

describe('§9.6.2 预置登录模板纯 JSON 序列化后脱离 Pro 包双入口挂载', () => {
  it('测试源码不依赖 Pro 生成包裸包导入（只用纯函数产出的 JSON）', () => {
    const forbidden = ['@maxid-open', 'vamis-pro'].join('/')
    expect(selfSourceText).not.toContain(forbidden)
  })

  it.each([
    ['vue', 'center'],
    ['sdk', 'center'],
    ['vue', 'split'],
    ['sdk', 'split'],
    ['vue', 'background'],
    ['sdk', 'background'],
  ] as const)(
    '入口 %s + 外观 %s：App pages[].bare 无壳承载自定义认证面板 Schema，无未知类型占位',
    async (entry, variant) => {
      window.history.replaceState({}, '', `/index.html?lang=zh#/login?from=portal`)
      const panelMarker = `PANEL_SLOT_${variant}_${entry}`
      const shell = createLoginShellTemplate({
        variant,
        title: `登录标题-${variant}`,
        panel: {
          type: 'container',
          className: 'injected-single-panel',
          body: [{ type: 'tpl', tpl: panelMarker }],
        },
      })
      const appSchema = {
        type: 'app',
        brandName: '示例后台',
        pages: [
          { label: '首页', url: '/home', schema: { type: 'page', body: '工作台正文' } },
          { label: '登录', url: '/login', bare: true, visible: false, schema: roundTrip(shell) },
        ],
      }
      const host = mountRuntime(entry, roundTrip(appSchema as SchemaObject), async () => ({
        status: 0,
        msg: '',
        data: {},
      }))
      await vi.waitFor(() => expect(host.textContent).toContain(panelMarker), { timeout: 5000 })

      expect(host.querySelector('[data-vamis-app]')).toBeTruthy()
      expect(host.querySelector(`.vamis-login-shell--${variant}`)).toBeTruthy()
      expect(host.querySelector('.vamis-app__nav')).toBeNull()
      expect(host.querySelector('.vamis-app__main')).toBeNull()
      expect(host.textContent).not.toContain('工作台正文')
      expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
      expect(host.querySelector('.vamis-renderer-error')).toBeNull()
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：内置 panelOptions 骨架脱离 App 单独挂载同样运行（认证面板在内存 Scope 切换，不落 URL/localStorage）',
    async (entry) => {
      window.history.replaceState({}, '', '/index.html#/standalone')
      const opts: CredentialSmsPanelOptions = {
        urls: {
          password: '/mock-auth/pair-check',
          sms: '/mock-auth/otp-check',
          sendCode: '/mock-auth/otp-send',
        },
        modeStateField: 'channelState',
        countDownVar: 'cooldownSec',
        countDownTpl: '${timeLeft}秒后重发',
        labels: {
          modePassword: '口令通道',
          modeSms: '短码通道',
          username: '用户标识',
          password: '访问口令',
          phone: '联系号码',
          smsCode: '动态码',
          sendCode: '发送动态码',
          submitPassword: '口令进入',
          submitSms: '短码进入',
          agreement: '勾选同意协议条款',
        },
        fieldMapping: {
          username: 'principalId',
          password: 'secretInput',
          phone: 'targetMobile',
          smsCode: 'otpDigits',
        },
        agreement: { show: true, required: true, targetField: 'termsAgreed' },
      }
      const shell = createLoginShellTemplate({ variant: 'center', panelOptions: opts })
      const fetcher = vi.fn(async (api: ApiObject) => {
        const url = String(api.url || '')
        if (url === '/mock-auth/otp-send') {
          return { status: 0, msg: '', data: { cooldownSec: 29 } }
        }
        return { status: 0, msg: '', data: { tokenPreview: 'issued' } }
      })
      const notify = vi.fn()
      const host = mountRuntime(entry, roundTrip(shell), fetcher, notify)
      await flush(14)

      // 初始密码面板可见，短信面板未挂载
      expect(host.querySelector('input[name="username"]')).toBeTruthy()
      expect(host.querySelector('input[type="password"]')).toBeTruthy()
      expect(host.querySelector('input[name="phone"]')).toBeNull()
      for (const text of ['口令通道', '短码通道', '用户标识', '访问口令', '口令进入', '勾选同意协议条款']) {
        expect(host.textContent, text).toContain(text)
      }

      // 填密码，不勾协议直接提交 → 本地必填拦截，后端 0 调用
      await typeInput(host.querySelector('input[name="username"]') as HTMLInputElement, 'neo')
      await typeInput(host.querySelector('input[type="password"]') as HTMLInputElement, 'pw-local-1')
      buttonByText(host, '口令进入')!.click()
      await flush(12)
      expect(fetchCallsTo(fetcher, '/mock-auth/pair-check')).toHaveLength(0)

      // 勾选协议后提交 → 请求 body 只含映射后的字段白名单
      checkboxByOptionText(host, '勾选同意协议条款')!.click()
      await flush(6)
      buttonByText(host, '口令进入')!.click()
      await vi.waitFor(
        () => {
          const calls = fetchCallsTo(fetcher, '/mock-auth/pair-check')
          expect(calls.length).toBe(1)
          expect(objData(calls[0]![0])).toEqual({
            principalId: 'neo',
            secretInput: 'pw-local-1',
            termsAgreed: true,
          })
        },
        { timeout: 5000 },
      )

      // 切到短码通道：密码表单 DOM 卸载（隐藏 required 不会干扰短信表单）
      buttonByText(host, '短码通道')!.click()
      await flush(12)
      expect(host.querySelector('input[name="username"]')).toBeNull()
      expect(host.querySelector('input[type="password"]')).toBeNull()
      const phoneInput = host.querySelector('input[name="phone"]') as HTMLInputElement
      expect(phoneInput).toBeTruthy()

      await typeInput(phoneInput, '13800138000')
      await typeInput(host.querySelector('input[name="smsCode"]') as HTMLInputElement, '246810')

      // 短码表单协议未勾选 → 本地拦截；勾选后发码按钮先触发，验证动态 countDown 变量名与发码字段映射
      buttonByText(host, '短码进入')!.click()
      await flush(10)
      expect(fetchCallsTo(fetcher, '/mock-auth/otp-check')).toHaveLength(0)

      const sendBtn = buttonByText(host, '发送动态码')!
      expect(sendBtn.disabled).toBe(false)
      sendBtn.click()
      await vi.waitFor(
        () => {
          const liveBtn = buttonByText(host, '发送动态码') || findButtonContaining(host, '29')
          expect(liveBtn).toBeTruthy()
          expect(liveBtn!.textContent).toContain('29秒后重发')
          expect(liveBtn!.disabled).toBe(true)
        },
        { timeout: 5000 },
      )
      const sendCalls = fetchCallsTo(fetcher, '/mock-auth/otp-send')
      expect(sendCalls).toHaveLength(1)
      expect(objData(sendCalls[0]![0])).toEqual({ targetMobile: '13800138000' })

      // 勾选短码表单协议后提交短码登录：隐藏密码分支完全不参与
      checkboxByOptionText(host, '勾选同意协议条款')!.click()
      await flush(6)
      buttonByText(host, '短码进入')!.click()
      await vi.waitFor(
        () => {
          const calls = fetchCallsTo(fetcher, '/mock-auth/otp-check')
          expect(calls.length).toBe(1)
          expect(objData(calls[0]![0])).toEqual({
            targetMobile: '13800138000',
            otpDigits: '246810',
            termsAgreed: true,
          })
        },
        { timeout: 5000 },
      )

      // 跨交互状态仅存内存数据域：不拼 URL query、不落 localStorage
      expect(window.location.href).not.toContain('channelState')
      expect(window.location.href).not.toContain('13800138000')
      expect(localStorage.getItem('channelState')).toBeNull()
      expect(localStorage.getItem('phone')).toBeNull()
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：发码接口业务失败时不进入倒计时，按钮保持可重试并给出错误通知',
    async (entry) => {
      const opts: CredentialSmsPanelOptions = {
        urls: {
          password: '/mock-fail/pair',
          sms: '/mock-fail/otp',
          sendCode: '/mock-fail/send',
        },
        initialMode: 'sms',
        countDownVar: 'waitSec',
        labels: { sendCode: '请求验证码X' },
      }
      const panel = createCredentialSmsPanelTemplate(opts)
      const fetcher = vi.fn(async () => ({ status: 4801, msg: '发送过于频繁', data: {} }))
      const notify = vi.fn()
      const host = mountRuntime(entry, roundTrip(panel), fetcher, notify)
      await vi.waitFor(() => expect(buttonByText(host, '请求验证码X')).toBeTruthy(), { timeout: 5000 })
      const btn = buttonByText(host, '请求验证码X')!
      btn.click()
      await flush(16)
      const after = buttonByText(host, '请求验证码X')!
      expect(after).toBeTruthy()
      expect(after.disabled).toBe(false)
      expect(after.textContent?.trim()).toBe('请求验证码X')
      expect(fetchCallsTo(fetcher, '/mock-fail/send')).toHaveLength(1)
      expect(notify).toHaveBeenCalled()
    },
  )
})

function objData(apiLike: unknown): Rec {
  const api = (apiLike && typeof apiLike === 'object' ? apiLike : {}) as Rec
  return (api.data && typeof api.data === 'object' ? api.data : {}) as Rec
}

function findButtonContaining(host: HTMLElement, needle: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(needle),
  )
}
