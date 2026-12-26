import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, type ApiObject, type SchemaObject } from '@maxid-open/vamis-core'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import selfSourceText from './auth-multistep-ui.test.ts?raw'
import { embed, type EmbedEnv } from '../src/embed'
import {
  createMultiStepPanelTemplate,
  createPasswordChangeLogoutSequence,
  createStepTransitionAction,
} from '../../vamis-pro/src/presets/auth-multistep'

type Rec = Record<string, unknown>
type Fetcher = NonNullable<EmbedEnv['fetcher']>

const mounted: Array<() => void> = []
const origHref = window.location.href

afterEach(() => {
  while (mounted.length) mounted.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origHref)
  localStorage.clear()
  vi.restoreAllMocks()
})

async function flush(rounds = 3) {
  const n = Math.max(1, Math.min(rounds, 4))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 4; j++) await nextTick()
    await new Promise((r) => setTimeout(r, 15))
  }
  for (let j = 0; j < 4; j++) await nextTick()
}

function roundTrip(schema: SchemaObject): SchemaObject {
  return JSON.parse(JSON.stringify(schema)) as SchemaObject
}

function mountRuntime(
  entry: 'vue' | 'sdk',
  schema: SchemaObject,
  env: { fetcher: Fetcher; notify?: (type: string, msg: string) => void; jumpTo?: (to: string, opts?: unknown) => void },
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const runtimeEnv = {
    fetcher: env.fetcher,
    notify: env.notify ?? (() => {}),
    ...(env.jumpTo ? { jumpTo: env.jumpTo } : {}),
  }
  if (entry === 'sdk') {
    const handle = embed(host, schema, undefined, runtimeEnv)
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
            { schema, env: runtimeEnv },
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
  await new Promise((r) => setTimeout(r, 20))
  await nextTick()
}

function buttonByText(host: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === text,
  )
}

const callsTo = (fetcher: { mock: { calls: unknown[][] } }, url: string) =>
  fetcher.mock.calls.filter((c) => String(((c[0] as ApiObject | undefined)?.url) || '') === url)

describe('§9.6.2 多步骤状态面板与登出重登片段纯 JSON 双入口验收', () => {
  it('测试源码不依赖 Pro 生成包裸包导入（只用纯函数产出的 JSON）', () => {
    const forbidden = ['@maxid-open', 'vamis-pro'].join('/')
    expect(selfSourceText).not.toContain(forbidden)
  })

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：多步骤内存状态跨表单推进、隐藏 required 隔离、附加 visibleOn 条件与 URL/localStorage 零污染',
    async (entry) => {
      window.history.replaceState({}, '', '/index.html?outer=1#/multi?keep=2')
      const schema = createMultiStepPanelTemplate({
        stateField: 'stageKey',
        hostName: 'multiFlowHost',
        initialStep: 'stageA',
        initialData: { extraReady: true, flowHint: '仅内存提示' },
        steps: [
          {
            value: 'stageA',
            panel: {
              type: 'form',
              wrapWithPanel: false,
              api: {
                method: 'post',
                url: '/flow/stage-a',
                dataType: 'json',
                data: { ticketCode: '${codeInput}' },
              },
              body: [
                { type: 'input-text', name: 'codeInput', label: '第一阶校验值', required: true },
                { type: 'submit', label: '提交第一阶', level: 'primary', primary: true },
              ],
              onEvent: {
                submitSucc: {
                  actions: [
                    createStepTransitionAction({
                      stateField: 'stageKey',
                      step: 'stageB',
                      target: 'multiFlowHost',
                    }),
                  ],
                },
              },
            },
          },
          {
            value: 'stageB',
            panel: {
              type: 'form',
              wrapWithPanel: false,
              api: { method: 'post', url: '/flow/stage-b', dataType: 'json' },
              body: [
                { type: 'input-password', name: 'freshSecret', label: '新口令', required: true },
                {
                  type: 'button',
                  label: '免提交进确认',
                  actionType: 'setValue',
                  target: 'multiFlowHost',
                  args: { value: { stageKey: 'stageC' } },
                },
                { type: 'submit', label: '提交第二阶', level: 'primary', primary: true },
              ],
            },
          },
          {
            value: 'stageC',
            visibleOn: 'extraReady === true',
            panel: { type: 'tpl', tpl: '第三阶额外确认已就绪' },
          },
        ],
      })

      const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: {} }))
      const host = mountRuntime(entry, roundTrip(schema), { fetcher })
      await vi.waitFor(() => expect(host.querySelector('input[name="codeInput"]')).toBeTruthy(), { timeout: 3000 })

      // 初始只在第一阶：后续阶段子树未挂载（隐藏分支 required 不会干扰）
      expect(host.querySelector('input[name="freshSecret"]')).toBeNull()
      expect(host.textContent).not.toContain('第三阶额外确认已就绪')
      expect(host.textContent).toContain('第一阶校验值')

      // 第一阶为空提交被本地 required 拦截
      buttonByText(host, '提交第一阶')!.click()
      await flush(10)
      expect(callsTo(fetcher, '/flow/stage-a')).toHaveLength(0)

      await typeInput(host.querySelector('input[name="codeInput"]') as HTMLInputElement, 'code-7788')
      buttonByText(host, '提交第一阶')!.click()
      await vi.waitFor(() => expect(host.querySelector('input[name="freshSecret"]')).toBeTruthy(), { timeout: 3000 })

      expect(callsTo(fetcher, '/flow/stage-a')).toHaveLength(1)
      expect(obj(callsTo(fetcher, '/flow/stage-a')[0]![0]).data).toEqual({ ticketCode: 'code-7788' })
      expect(host.querySelector('input[name="codeInput"]')).toBeNull()

      // 在第二阶内直接点普通按钮写外层 Scope（不经表单提交）进入第三阶
      buttonByText(host, '免提交进确认')!.click()
      await vi.waitFor(() => expect(host.textContent).toContain('第三阶额外确认已就绪'), { timeout: 3000 })
      expect(host.querySelector('input[name="freshSecret"]')).toBeNull()
      expect(callsTo(fetcher, '/flow/stage-b')).toHaveLength(0)

      // 内存状态不拼 URL query、不落 localStorage
      expect(window.location.search).toBe('?outer=1')
      expect(window.location.hash).toBe('#/multi?keep=2')
      expect(localStorage.getItem('stageKey')).toBeNull()
      expect(localStorage.getItem('extraReady')).toBeNull()

      // 附加 visibleOn 为 false 时：即使 initialStep 命中第三阶也不渲染第三阶子树
      const strictSchema = createMultiStepPanelTemplate({
        stateField: 'stageKey',
        hostName: 'strictFlowHost',
        initialStep: 'stageC',
        initialData: { extraReady: false },
        steps: [
          { value: 'stageA', panel: { type: 'tpl', tpl: 'A' } },
          { value: 'stageC', visibleOn: 'extraReady === true', panel: { type: 'tpl', tpl: '不应显示的第三阶' } },
        ],
      })
      const host2 = mountRuntime(entry, roundTrip(strictSchema), { fetcher })
      await flush(12)
      expect(host2.textContent).not.toContain('不应显示的第三阶')
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：改密成功登出重登片段挂 Form submitSucc 串行执行（登出完成后才跳登录 URL，不泄露口令）',
    async (entry) => {
      const order: string[] = []
      const jumpTo = vi.fn((to: string) => {
        order.push('jump:' + to)
      })
      const schema = {
        type: 'form',
        wrapWithPanel: false,
        api: {
          method: 'post',
          url: '/flow/rotate-secret',
          dataType: 'json',
          data: { freshSecret: '${newSecretInput}' },
        },
        body: [
          { type: 'input-password', name: 'newSecretInput', label: '设置新口令', required: true },
          { type: 'submit', label: '确认修改口令', level: 'primary', primary: true },
        ],
        onEvent: {
          submitSucc: {
            actions: [
              createPasswordChangeLogoutSequence({
                logoutUrl: '/flow/session-end',
                loginUrl: '/index.html#/relogin',
                logoutData: { reason: 'credential-rotated' },
              }),
            ],
          },
        },
      }
      const fetcher = vi.fn(async (api: ApiObject) => {
        const url = String(api.url || '')
        if (url === '/flow/rotate-secret') {
          order.push('rotate-api')
          return { status: 0, msg: '', data: { rotated: true } }
        }
        if (url === '/flow/session-end') {
          order.push('logout-api')
          return { status: 0, msg: '', data: {} }
        }
        return { status: 404, msg: 'unexpected', data: {} }
      })
      const notify = vi.fn()
      const host = mountRuntime(entry, roundTrip(schema as SchemaObject), { fetcher, notify, jumpTo })
      await vi.waitFor(() => expect(buttonByText(host, '确认修改口令')).toBeTruthy(), { timeout: 3000 })

      await typeInput(host.querySelector('input[type="password"]') as HTMLInputElement, 'SuperPlainPw!987')
      buttonByText(host, '确认修改口令')!.click()

      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(jumpTo).toHaveBeenCalledWith('/index.html#/relogin', expect.objectContaining({ actionType: 'url' }))
      // 严格串行顺序：改密 API → 登出 API → 登录跳转
      expect(order).toEqual(['rotate-api', 'logout-api', 'jump:/index.html#/relogin'])
      expect(callsTo(fetcher, '/flow/rotate-secret')).toHaveLength(1)
      expect(obj(callsTo(fetcher, '/flow/rotate-secret')[0]![0]).data).toEqual({ freshSecret: 'SuperPlainPw!987' })

      // 登出请求只带声明的 reason，不夹带新口令；跳转 URL 也不带口令
      const logoutBody = obj(callsTo(fetcher, '/flow/session-end')[0]![0]).data as Rec
      expect(logoutBody).toEqual({ reason: 'credential-rotated' })
      expect(JSON.stringify(logoutBody)).not.toContain('SuperPlainPw!987')
      expect(String(jumpTo.mock.calls[0]![0])).not.toContain('SuperPlainPw!987')
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：登出接口异常默认仍继续重登跳转（旧会话失效场景），continueOnLogoutError:false 则短路跳转并单次报错',
    async (entry) => {
      const buildPanel = (continueOnLogoutError?: boolean) => ({
        type: 'form',
        wrapWithPanel: false,
        api: { method: 'post', url: '/flow/rotate-2', dataType: 'json', data: { k: '${secretV}' } },
        body: [
          { type: 'input-text', name: 'secretV', label: '口令V', required: true },
          { type: 'submit', label: '提交V', primary: true, level: 'primary' },
        ],
        onEvent: {
          submitSucc: {
            actions: [
              createPasswordChangeLogoutSequence({
                logoutUrl: '/flow/logout-2',
                loginUrl: '/relogin-page',
                ...(continueOnLogoutError !== undefined ? { continueOnLogoutError } : {}),
              }),
            ],
          },
        },
      })

      // 默认容错：登出失败仍跳登录，且不弹 error toast（ignoreError 容错）
      const jump1 = vi.fn()
      const notify1 = vi.fn()
      const fetcher1 = vi.fn(async (api: ApiObject) => {
        if (String(api.url) === '/flow/logout-2') return { status: 4401, msg: '会话已失效', data: {} }
        return { status: 0, msg: '', data: {} }
      })
      const host1 = mountRuntime(entry, roundTrip(buildPanel(undefined) as SchemaObject), {
        fetcher: fetcher1,
        notify: notify1,
        jumpTo: jump1,
      })
      await vi.waitFor(() => expect(buttonByText(host1, '提交V')).toBeTruthy(), { timeout: 3000 })
      await typeInput(host1.querySelector('input[name="secretV"]') as HTMLInputElement, 'tmp-value')
      buttonByText(host1, '提交V')!.click()
      await vi.waitFor(() => expect(jump1).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(jump1).toHaveBeenCalledWith('/relogin-page', expect.anything())
      expect(notify1.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(0)

      // 显式不容错：登出失败短路，不跳登录，sequence 单次 error 通知
      const jump2 = vi.fn()
      const notify2 = vi.fn()
      const fetcher2 = vi.fn(async (api: ApiObject) => {
        if (String(api.url) === '/flow/logout-2') return { status: 4401, msg: '登出被拒绝', data: {} }
        return { status: 0, msg: '', data: {} }
      })
      const host2 = mountRuntime(entry, roundTrip(buildPanel(false) as SchemaObject), {
        fetcher: fetcher2,
        notify: notify2,
        jumpTo: jump2,
      })
      await vi.waitFor(() => expect(buttonByText(host2, '提交V')).toBeTruthy(), { timeout: 3000 })
      await typeInput(host2.querySelector('input[name="secretV"]') as HTMLInputElement, 'tmp-value-2')
      buttonByText(host2, '提交V')!.click()
      await flush(20)
      expect(callsTo(fetcher2, '/flow/logout-2')).toHaveLength(1)
      expect(jump2).not.toHaveBeenCalled()
      expect(notify2.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(1)
    },
  )
})

function obj(v: unknown): Rec {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {}
}
