import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, type ApiObject, type SchemaObject } from '@maxid-open/vamis-core'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import selfSourceText from './preset-runtime-only-ui.test.ts?raw'
import { embed, type EmbedEnv } from '../src/embed'
import { createCredentialSmsPanelTemplate, createLoginShellTemplate } from '../../vamis-pro/src/presets/auth-login'
import {
  createMultiStepPanelTemplate,
  createPasswordChangeLogoutSequence,
  createStepTransitionAction,
} from '../../vamis-pro/src/presets/auth-multistep'
import {
  createExceptionPageTemplate,
  createProfilePageTemplate,
  createResultTemplate,
  createSocialSsoButtonFragment,
} from '../../vamis-pro/src/presets/profile-status'

type Fetcher = NonNullable<EmbedEnv['fetcher']>

const mounted: Array<() => void> = []

afterEach(() => {
  while (mounted.length) mounted.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/index.html')
  localStorage.clear()
  vi.restoreAllMocks()
})

async function flush(rounds = 3) {
  const n = Math.max(1, Math.min(rounds, 5))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 4; j++) await nextTick()
    await new Promise((r) => setTimeout(r, 15))
  }
  for (let j = 0; j < 4; j++) await nextTick()
}

/** 模拟跨网络/落盘纯文本 JSON 传输后只由运行端解析挂载 */
function serializeOnly(schema: unknown): SchemaObject {
  const text: string = JSON.stringify(schema)
  const parsed: unknown = JSON.parse(text)
  return parsed as SchemaObject
}

function mountPureRuntime(
  entry: 'vue' | 'sdk',
  schema: SchemaObject,
  opts: {
    fetcher?: Fetcher
    notify?: (type: string, msg: string) => void
    jumpTo?: (to: string, opts?: unknown) => void
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const fetcher: Fetcher = opts.fetcher ?? (async () => ({ status: 0, msg: '', data: {} }))
  const runtimeEnv = {
    fetcher,
    notify: opts.notify ?? (() => {}),
    ...(opts.jumpTo ? { jumpTo: opts.jumpTo } : {}),
  }
  if (entry === 'sdk') {
    const handle = embed(host, schema, undefined, runtimeEnv)
    const dispose = () => {
      handle.unmount()
      host.remove()
    }
    mounted.push(dispose)
    return { host, dispose }
  }
  const app: App = createApp(
    defineComponent({
      setup() {
        return () =>
          h(
            VamisRoot,
            { schema, env: runtimeEnv },
            { default: () => [h(OverlayHost), h(ToastHost)] },
          )
      },
    }),
  )
  app.use(createPinia())
  app.mount(host)
  const dispose = () => {
    app.unmount()
    host.remove()
  }
  mounted.push(dispose)
  return { host, dispose }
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

function assertCleanMount(host: HTMLElement) {
  expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
  expect(host.querySelector('.vamis-renderer-error')).toBeNull()
  expect(host.querySelector('iframe')).toBeNull()
}

describe('§9.6.2 第 5 项：所有模板 JSON 序列化后脱离 Pro 包在 VamisRoot 与 vamis.embed 直接挂载', () => {
  it('测试源码自身不含 Pro 生成包裸包名依赖（只用相对路径取纯函数产出静态 JSON）', () => {
    const forbidden = ['@maxid-open', 'vamis-pro'].join('/')
    expect(selfSourceText).not.toContain(forbidden)
  })

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：三套登录骨架（自定义 panel 与内置 panelOptions 两种来源）序列化后脱离 App/Pro 直接挂载',
    async (entry) => {
      for (const variant of ['center', 'split', 'background'] as const) {
        const marker = `MARK_${variant}_${entry}`
        const s1 = createLoginShellTemplate({
          variant,
          title: `外观标题${variant}`,
          panel: { type: 'container', body: [{ type: 'tpl', tpl: marker }] },
        })
        const m1 = mountPureRuntime(entry, serializeOnly(s1))
        await vi.waitFor(() => expect(m1.host.textContent).toContain(marker), { timeout: 3000 })
        expect(m1.host.querySelector(`.vamis-login-shell--${variant}`)).toBeTruthy()
        expect(m1.host.querySelector('[data-vamis-app]')).toBeNull()
        assertCleanMount(m1.host)
        m1.dispose()

        const s2 = createLoginShellTemplate({
          variant,
          panelOptions: {
            urls: { password: `/rt/${variant}/pwd`, sms: `/rt/${variant}/sms`, sendCode: `/rt/${variant}/send` },
            countDownVar: 'waitSec',
          },
        })
        const m2 = mountPureRuntime(entry, serializeOnly(s2))
        await vi.waitFor(() => expect(m2.host.querySelector('input[type="password"]')).toBeTruthy(), { timeout: 3000 })
        assertCleanMount(m2.host)
        m2.dispose()
      }
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：账号短信面板纯 Schema 序列化后独立挂载，模式切换交互正常',
    async (entry) => {
      const schema = createCredentialSmsPanelTemplate({
        urls: { password: '/rt/pair', sms: '/rt/otp', sendCode: '/rt/send' },
        labels: { modePassword: '口令方式RT', modeSms: '短信方式RT' },
        countDownVar: 'sec',
      })
      const m = mountPureRuntime(entry, serializeOnly(schema))
      await vi.waitFor(() => expect(m.host.querySelector('input[type="password"]')).toBeTruthy(), { timeout: 3000 })
      buttonByText(m.host, '短信方式RT')!.click()
      await vi.waitFor(() => expect(m.host.querySelector('input[name="phone"]')).toBeTruthy(), { timeout: 3000 })
      expect(m.host.querySelector('input[type="password"]')).toBeNull()
      assertCleanMount(m.host)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：多步骤骨架与步骤切换动作片段序列化后跨层推进；登出重登序列片段挂事件后真实执行',
    async (entry) => {
      // 1. createStepTransitionAction 直接展开在按钮节点上，点击驱动多步骤骨架切换
      const multi = createMultiStepPanelTemplate({
        stateField: 'rtStage',
        hostName: 'rtMultiHost',
        steps: [
          {
            value: 'one',
            panel: {
              type: 'container',
              body: [
                { type: 'tpl', tpl: 'RT_STEP_ONE' },
                {
                  type: 'button',
                  label: 'RT进第二阶',
                  ...createStepTransitionAction({ stateField: 'rtStage', step: 'two', target: 'rtMultiHost' }),
                },
              ],
            },
          },
          { value: 'two', panel: { type: 'tpl', tpl: 'RT_STEP_TWO' } },
        ],
      })
      const m1 = mountPureRuntime(entry, serializeOnly(multi))
      await vi.waitFor(() => expect(buttonByText(m1.host, 'RT进第二阶')).toBeTruthy(), { timeout: 3000 })
      expect(m1.host.textContent).toContain('RT_STEP_ONE')
      buttonByText(m1.host, 'RT进第二阶')!.click()
      await vi.waitFor(() => expect(m1.host.textContent).toContain('RT_STEP_TWO'), { timeout: 3000 })
      expect(m1.host.textContent).not.toContain('RT_STEP_ONE')
      assertCleanMount(m1.host)

      // 2. createPasswordChangeLogoutSequence 嵌入 Form submitSucc 事件 actions，纯 JSON 往返后运行
      const formSchema: SchemaObject = {
        type: 'form',
        wrapWithPanel: false,
        api: { method: 'post', url: '/rt/form-change', dataType: 'json' },
        body: [
          { type: 'input-text', name: 'v', label: '值', required: true },
          { type: 'submit', label: 'RT提交改密', primary: true, level: 'primary' },
        ],
        onEvent: {
          submitSucc: {
            actions: [
              serializeOnly(
                createPasswordChangeLogoutSequence({
                  logoutUrl: '/rt/form-logout',
                  loginUrl: '/rt/login-after',
                }),
              ) as never,
            ],
          },
        },
      }
      const calls: string[] = []
      const fetcher = vi.fn(async (api: ApiObject) => {
        calls.push('api:' + String(api.url))
        return { status: 0, msg: '', data: {} }
      })
      const jumpTo = vi.fn((to: string) => {
        calls.push('jump:' + to)
      })
      const m2 = mountPureRuntime(entry, serializeOnly(formSchema), { fetcher, jumpTo })
      await vi.waitFor(() => expect(buttonByText(m2.host, 'RT提交改密')).toBeTruthy(), { timeout: 3000 })
      await typeInput(m2.host.querySelector('input[name="v"]') as HTMLInputElement, 'hello')
      buttonByText(m2.host, 'RT提交改密')!.click()
      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(calls).toEqual(['api:/rt/form-change', 'api:/rt/form-logout', 'jump:/rt/login-after'])
      assertCleanMount(m2.host)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：社交/SSO 按钮数组片段与 Profile/改密页纯 JSON 独立挂载与交互运行',
    async (entry) => {
      const buttons = createSocialSsoButtonFragment([
        { label: 'RT联合登录一', url: 'https://idp-rt.example.com/auth1' },
        { label: 'RT联合登录二', url: '/sso/rt-two' },
      ])
      const jumpTo = vi.fn()
      const m1 = mountPureRuntime(entry, serializeOnly({ type: 'page', body: buttons }), { jumpTo })
      await vi.waitFor(() => expect(buttonByText(m1.host, 'RT联合登录二')).toBeTruthy(), { timeout: 3000 })
      assertCleanMount(m1.host)
      buttonByText(m1.host, 'RT联合登录二')!.click()
      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledWith('/sso/rt-two', expect.anything()), { timeout: 3000 })

      const profile = createProfilePageTemplate({
        profile: {
          url: '/rt/prof/save',
          initUrl: '/rt/prof/init',
          fields: [
            { name: 'nick', label: 'RT资料昵称', required: true },
            { name: 'email', label: 'RT资料邮箱', inputType: 'input-email' },
          ],
        },
        password: {
          url: '/rt/prof/pwd',
          labels: { oldPassword: 'RT原口令', newPassword: 'RT新口令', confirmPassword: 'RT确认口令' },
        },
      })
      const fetcher = vi.fn(async () => ({
        status: 0,
        msg: '',
        data: { nick: 'RT回填昵称值', email: 'rt@example.test' },
      }))
      const m2 = mountPureRuntime(entry, serializeOnly(profile), { fetcher })
      await vi.waitFor(
        () => expect((m2.host.querySelector('input[name="nick"]') as HTMLInputElement | null)?.value).toBe('RT回填昵称值'),
        { timeout: 3000 },
      )
      expect(hostTextContains(m2.host, 'RT资料昵称') && hostTextContains(m2.host, 'RT原口令')).toBe(true)
      expect(m2.host.querySelectorAll('input[type="password"]').length).toBe(3)
      assertCleanMount(m2.host)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：403/404/500 异常模板与四种结果模板全部序列化后独立挂载无未知占位',
    async (entry) => {
      const outputs: unknown[] = [
        createExceptionPageTemplate({ kind: '403', homeUrl: '/home403' }),
        createExceptionPageTemplate({ kind: '404' }),
        createExceptionPageTemplate({ kind: '500' }),
        createResultTemplate({ kind: 'success', title: 'RT成功结果' }),
        createResultTemplate({ kind: 'error' }),
        createResultTemplate({ kind: 'warning' }),
        createResultTemplate({ kind: 'info' }),
      ]
      for (const schema of outputs) {
        const m = mountPureRuntime(entry, serializeOnly(schema))
        await flush(2)
        assertCleanMount(m.host)
        expect(m.host.textContent?.trim().length).toBeGreaterThan(0)
        m.dispose()
      }
      expect(buttonByText(document.body as HTMLElement, '不存在的按钮')).toBeUndefined()
    },
  )
})

function hostTextContains(host: HTMLElement, text: string): boolean {
  return Boolean(host.textContent && host.textContent.includes(text))
}
