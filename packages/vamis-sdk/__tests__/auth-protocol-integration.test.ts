import { afterEach, describe, expect, it, vi } from 'vitest'
import presetAuthLoginRaw from '../../vamis-pro/src/presets/auth-login.ts?raw'
import presetAuthMultistepRaw from '../../vamis-pro/src/presets/auth-multistep.ts?raw'
import presetProfileStatusRaw from '../../vamis-pro/src/presets/profile-status.ts?raw'
import presetSharedRaw from '../../vamis-pro/src/presets/shared.ts?raw'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, type ApiObject, type SchemaObject } from '@maxid-open/vamis-core'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import selfSourceText from './auth-protocol-integration.test.ts?raw'
import { embed, type EmbedEnv } from '../src/embed'
import { createPassportRefBackend, createHeteroBackend, type SimulatedBackend } from './fixtures/auth-protocol-backends'
import {
  buildAuthFlowSchema,
  makeHeteroFlowParams,
  makePassportRefFlowParams,
  stepWrapperValues,
} from './auth-flow-configs'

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
  const n = Math.max(1, Math.min(rounds, 6))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 4; j++) await nextTick()
    await new Promise((r) => setTimeout(r, 15))
  }
  for (let j = 0; j < 4; j++) await nextTick()
}

function mountFlow(
  entry: 'vue' | 'sdk',
  params: ReturnType<typeof makePassportRefFlowParams>,
  backend: SimulatedBackend,
  options: { confirmResult?: boolean } = {},
) {
  const jsonText = JSON.stringify(buildAuthFlowSchema(params))
  const schema = JSON.parse(jsonText) as SchemaObject
  const jumpTo = vi.fn()
  const confirm = vi.fn(async (_msg: string, _title?: string) => options.confirmResult ?? true)
  const notify = vi.fn()

  const host = document.createElement('div')
  document.body.appendChild(host)
  const runtimeEnv = {
    fetcher: backend.fetcher as unknown as Fetcher,
    notify,
    jumpTo,
    confirm,
  }
  if (entry === 'sdk') {
    const handle = embed(host, schema, undefined, runtimeEnv)
    const unmount = () => {
      handle.unmount()
      host.remove()
    }
    mounted.push(unmount)
  } else {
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
  }
  return { host, jumpTo, confirm, notify }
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

function urlsCalled(backend: SimulatedBackend): string[] {
  return backend.calls.map((c) => c.url)
}

function callsFor(backend: SimulatedBackend, url: string) {
  return backend.calls.filter((c) => c.url === url)
}

function errorNotifies(notify: ReturnType<typeof vi.fn>) {
  return notify.mock.calls.filter((c) => c[0] === 'error')
}

function assertClean(host: HTMLElement) {
  expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
  expect(host.querySelector('.vamis-renderer-error')).toBeNull()
  expect(host.querySelector('iframe')).toBeNull()
}

describe('§9.6.3 第 1 项：双异构多 API 后端驱动同一批参数化预置模板双入口集成验收', () => {
  it('测试源码零 Pro 裸包导入，且两套 Mock 与配置只在测试侧、vamis-pro/src 不含其专属协议词', async () => {
    const forbiddenPkg = ['@maxid-open', 'vamis-pro'].join('/')
    expect(selfSourceText).not.toContain(forbiddenPkg)

    const sources: Array<[string, string]> = [
      ['auth-login.ts', presetAuthLoginRaw],
      ['auth-multistep.ts', presetAuthMultistepRaw],
      ['profile-status.ts', presetProfileStatusRaw],
      ['shared.ts', presetSharedRaw],
    ]
    for (const [fileName, text] of sources) {
      for (const word of [
        'identity-portal',
        'v2-gateway',
        'userAcct',
        'mobileAccount',
        'secretCode',
        'errNo',
        'flowMode',
        'needSms',
        'passportFlowHost',
        'gatewayFlowHost',
      ]) {
        expect(text, `${fileName} must not contain ${word}`).not.toContain(word)
      }
    }
  })

  it.each(['vue', 'sdk'] as const)(
    '后端 A + 入口 %s：预检 → 分支短信（跨断点 key 内存传递 + 发码倒计时）→ 换 token(outputVar 新键) → 建会话 → 首次改密 → 登出重登',
    async (entry) => {
      const backend = createPassportRefBackend()
      const params = makePassportRefFlowParams({ secondStep: true, passwordChange: true, deviceConfirm: false })
      const { host, jumpTo, confirm, notify } = mountFlow(entry, params, backend)

      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      expect(host.textContent).toContain('门户账号标签')
      assertClean(host)

      await typeInput(host.querySelector(`input[name="${params.fieldNames.account}"]`) as HTMLInputElement, 'sms.first.user')
      await typeInput(host.querySelector(`input[name="${params.fieldNames.secret}"]`) as HTMLInputElement, 'PortalInit!8')
      buttonByText(host, '门户预检按钮')!.click()

      // 切到短信面板：预检密码表单卸载，只调用了 pre-check（未提前调换 token/短信校验）
      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.otp}"]`)).toBeTruthy(), { timeout: 3000 })
      expect(host.querySelector(`input[name="${params.fieldNames.secret}"]`)).toBeNull()
      expect(urlsCalled(backend)).toEqual(['/identity-portal/pre-check'])

      const preBody = callsFor(backend, '/identity-portal/pre-check')[0]!.body
      expect(preBody).toEqual({ userAcct: 'sms.first.user', userSecret: 'PortalInit!8' })
      expect(Object.keys(preBody).sort()).toEqual(['userAcct', 'userSecret'].sort())

      // 点击短信面板里的发码 ajax 按钮：api.data 映射 key 来自外层内存 Scope，响应写回后动态倒计时 33 秒启动
      buttonByText(host, '门户发码按钮')!.click()
      await vi.waitFor(() => {
        const btn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('33秒后可重发'))
        expect(btn, 'countdown button should show 33s').toBeTruthy()
        expect(btn!.disabled).toBe(true)
      }, { timeout: 3000 })
      expect(callsFor(backend, '/identity-portal/sms/resend')[0]!.body).toEqual({ flowKey: 'FK-1001' })

      // 填短信码提交：服务端强制校验 SMS 已通过后才允许 token/issue（Mock 内置门禁）
      await typeInput(host.querySelector(`input[name="${params.fieldNames.otp}"]`) as HTMLInputElement, '246810')
      buttonByText(host, '门户校验短信码按钮')!.click()

      // 换 token 后的滚动新 formKey 经 outputVar 传到建会话，建会话 firstFlag=1 切到首次改密步骤
      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.newPwd}"]`)).toBeTruthy(), { timeout: 3000 })
      expect(callsFor(backend, '/identity-portal/session/form')[0]!.body).toEqual({
        formKey: 'FMK-FK-1001',
        token: 'TOK-FK-1001',
      })
      expect(callsFor(backend, '/identity-portal/token/issue')).toHaveLength(1)

      await typeInput(host.querySelector(`input[name="${params.fieldNames.newPwd}"]`) as HTMLInputElement, 'BrandNew!2026')
      buttonByText(host, '门户确认改密按钮')!.click()

      // 改密 -> 登出 -> 跳登录 URL 严格串行
      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(jumpTo).toHaveBeenCalledWith('/index.html#/portal-login', expect.anything())
      expect(backend.stats.rotatedCount).toBe(1)
      expect(backend.stats.logoutCount).toBe(1)
      expect(backend.stats.kickCount).toBe(0)
      expect(confirm).not.toHaveBeenCalled() // deviceConfirm 子集未开启，0 次确认

      const allUrls = urlsCalled(backend)
      expect(allUrls).toEqual([
        '/identity-portal/pre-check',
        '/identity-portal/sms/resend',
        '/identity-portal/sms/verify',
        '/identity-portal/token/issue',
        '/identity-portal/session/form',
        '/identity-portal/password/rotate',
        '/identity-portal/session/end',
      ])
      expect(errorNotifies(notify)).toHaveLength(0)
      expect(window.location.hash).not.toContain('passportStage')
      expect(localStorage.getItem('flowKey')).toBeNull()
      assertClean(host)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '后端 A + 入口 %s：直接进入分支（换 token→建会话→完成态，不发短信不改密）与预检业务码失败短路 0 后续调用',
    async (entry) => {
      // 直接进入子集
      const directBackend = createPassportRefBackend()
      const params = makePassportRefFlowParams()
      const m1 = mountFlow(entry, params, directBackend)
      await vi.waitFor(() => expect(m1.host.querySelector(`input[name="${params.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(m1.host.querySelector(`input[name="${params.fieldNames.account}"]`) as HTMLInputElement, 'direct.user')
      await typeInput(m1.host.querySelector(`input[name="${params.fieldNames.secret}"]`) as HTMLInputElement, 'DirectPass!9')
      buttonByText(m1.host, '门户预检按钮')!.click()

      await vi.waitFor(() => expect(m1.host.textContent).toContain('门户登录已完成面板'), { timeout: 3000 })
      expect(urlsCalled(directBackend)).toEqual([
        '/identity-portal/pre-check',
        '/identity-portal/token/issue',
        '/identity-portal/session/form',
      ])
      expect(m1.host.querySelector(`input[name="${params.fieldNames.otp}"]`)).toBeNull()
      expect(directBackend.stats.rotatedCount).toBe(0)
      expect(directBackend.stats.logoutCount).toBe(0)
      expect(m1.jumpTo).not.toHaveBeenCalled()
      expect(errorNotifies(m1.notify)).toHaveLength(0)

      // 预检返回字符串失败业务码 'E_CRED'：submitSucc 不触发，后续 API 全部 0 调用
      const badBackend = createPassportRefBackend()
      const m2 = mountFlow(entry, params, badBackend)
      await vi.waitFor(() => expect(m2.host.querySelector(`input[name="${params.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(m2.host.querySelector(`input[name="${params.fieldNames.account}"]`) as HTMLInputElement, 'bad.user')
      await typeInput(m2.host.querySelector(`input[name="${params.fieldNames.secret}"]`) as HTMLInputElement, 'WrongPass!1')
      buttonByText(m2.host, '门户预检按钮')!.click()

      await vi.waitFor(() => expect(errorNotifies(m2.notify).length).toBeGreaterThan(0), { timeout: 3000 })
      await flush(4)
      expect(urlsCalled(badBackend)).toEqual(['/identity-portal/pre-check'])
      expect(m2.host.querySelector(`input[name="${params.fieldNames.account}"]`)).toBeTruthy()
      expect(m2.host.textContent).not.toContain('门户登录已完成面板')
      expect(m2.jumpTo).not.toHaveBeenCalled()
      assertClean(m2.host)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '后端 A + 入口 %s：多端确认子集开启时确认/取消行为正确，子集关闭时 0 确认且分支结构不生成',
    async (entry) => {
      const onParams = makePassportRefFlowParams({ secondStep: false, passwordChange: false, deviceConfirm: true })
      const onSchema = buildAuthFlowSchema(onParams)
      // 子集关闭 secondStep/passwordChange：步骤包装只含 credential 与 done 两项
      expect(stepWrapperValues(onSchema)).toHaveLength(2)
      expect(JSON.stringify(onSchema)).not.toContain('portalOtpInput')
      expect(JSON.stringify(onSchema)).not.toContain('portalNewPwdInput')

      // 取消确认：后续 kick/token/session 0 调用，不误报失败
      const cancelBackend = createPassportRefBackend()
      const mc = mountFlow(entry, onParams, cancelBackend, { confirmResult: false })
      await vi.waitFor(() => expect(mc.host.querySelector(`input[name="${onParams.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(mc.host.querySelector(`input[name="${onParams.fieldNames.account}"]`) as HTMLInputElement, 'multi.device.user')
      await typeInput(mc.host.querySelector(`input[name="${onParams.fieldNames.secret}"]`) as HTMLInputElement, 'MultiPass!1')
      buttonByText(mc.host, '门户预检按钮')!.click()

      await vi.waitFor(() => expect(mc.confirm).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(mc.confirm.mock.calls[0]![0]).toBe('检测到其他在线端，确认踢出并继续？')
      await flush(5)
      expect(urlsCalled(cancelBackend)).toEqual(['/identity-portal/pre-check'])
      expect(mc.host.querySelector(`input[name="${onParams.fieldNames.account}"]`)).toBeTruthy()
      expect(mc.jumpTo).not.toHaveBeenCalled()
      expect(errorNotifies(mc.notify)).toHaveLength(0)

      // 确认放行：kick → token/issue → session/form → 完成态
      const okBackend = createPassportRefBackend()
      const mok = mountFlow(entry, onParams, okBackend, { confirmResult: true })
      await vi.waitFor(() => expect(mok.host.querySelector(`input[name="${onParams.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(mok.host.querySelector(`input[name="${onParams.fieldNames.account}"]`) as HTMLInputElement, 'multi.device.user')
      await typeInput(mok.host.querySelector(`input[name="${onParams.fieldNames.secret}"]`) as HTMLInputElement, 'MultiPass!1')
      buttonByText(mok.host, '门户预检按钮')!.click()

      await vi.waitFor(() => expect(mok.host.textContent).toContain('门户登录已完成面板'), { timeout: 3000 })
      expect(okBackend.stats.kickCount).toBe(1)
      expect(urlsCalled(okBackend)).toEqual([
        '/identity-portal/pre-check',
        '/identity-portal/session/kick',
        '/identity-portal/token/issue',
        '/identity-portal/session/form',
      ])

      // 子集关闭 deviceConfirm：即使后端返回 otherSession:true，也不弹确认，走直接分支完成
      const offParams = makePassportRefFlowParams({ secondStep: false, passwordChange: false, deviceConfirm: false })
      const offBackend = createPassportRefBackend()
      const moff = mountFlow(entry, offParams, offBackend)
      await vi.waitFor(() => expect(moff.host.querySelector(`input[name="${offParams.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(moff.host.querySelector(`input[name="${offParams.fieldNames.account}"]`) as HTMLInputElement, 'multi.device.user')
      await typeInput(moff.host.querySelector(`input[name="${offParams.fieldNames.secret}"]`) as HTMLInputElement, 'MultiPass!1')
      buttonByText(moff.host, '门户预检按钮')!.click()

      await vi.waitFor(() => expect(moff.host.textContent).toContain('门户登录已完成面板'), { timeout: 3000 })
      expect(moff.confirm).not.toHaveBeenCalled()
      expect(offBackend.stats.kickCount).toBe(0)
      expect(urlsCalled(offBackend)).toEqual([
        '/identity-portal/pre-check',
        '/identity-portal/token/issue',
        '/identity-portal/session/form',
      ])
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '后端 B + 入口 %s：异构信封与枚举分支驱动 2FA 面板切换、动态码换发新 challengeId 后验证并一步 session-mint 完成',
    async (entry) => {
      const backend = createHeteroBackend()
      const params = makeHeteroFlowParams()
      expect(params.variant).toBe('split')
      const { host, jumpTo, notify } = mountFlow(entry, params, backend)

      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      expect(host.querySelector('.vamis-login-shell--split')).toBeTruthy()
      expect(host.textContent).toContain('异构手机号标签')
      expect(host.textContent).not.toContain('门户账号标签')
      assertClean(host)

      await typeInput(host.querySelector(`input[name="${params.fieldNames.account}"]`) as HTMLInputElement, '13800000002')
      await typeInput(host.querySelector(`input[name="${params.fieldNames.secret}"]`) as HTMLInputElement, 'HeteroKey!5')
      buttonByText(host, '异构预检提交钮')!.click()

      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.otp}"]`)).toBeTruthy(), { timeout: 3000 })
      expect(callsFor(backend, '/v2-gateway/entry-inspect')[0]!.body).toEqual({
        mobileAccount: '13800000002',
        secretCode: 'HeteroKey!5',
      })

      // 发码返回新的滚动 challengeId（CH-0002-R）与 cooldownSeconds:25，写入当前表单数据域
      buttonByText(host, '异构推送动态码钮')!.click()
      await vi.waitFor(() => {
        const btn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('25秒后重发'))
        expect(btn).toBeTruthy()
        expect(btn!.disabled).toBe(true)
      }, { timeout: 3000 })

      await typeInput(host.querySelector(`input[name="${params.fieldNames.otp}"]`) as HTMLInputElement, '135790')
      buttonByText(host, '异构验证 OTP 钮')!.click()

      await vi.waitFor(() => expect(host.textContent).toContain('异构会话已签发完成页'), { timeout: 3000 })
      // 验证请求携带的是发码响应写回的新 challengeId，后端确认 otpVerified 后 session-mint 一次成功
      expect(callsFor(backend, '/v2-gateway/otp-verify')[0]!.body).toEqual({
        challengeId: 'CH-0002-R',
        otpDigits: '135790',
      })
      expect(callsFor(backend, '/v2-gateway/session-mint')).toHaveLength(1)
      expect(callsFor(backend, '/v2-gateway/session-mint')[0]!.body).toEqual({ challengeId: 'CH-0002-R' })
      expect(urlsCalled(backend)).toEqual([
        '/v2-gateway/entry-inspect',
        '/v2-gateway/otp-push',
        '/v2-gateway/otp-verify',
        '/v2-gateway/session-mint',
      ])
      // 未调用协议 A 的 token/issue 或 session/form；非首次过期所以无改密/登出/跳转
      expect(urlsCalled(backend).some((u) => u.includes('token/issue') || u.includes('session/form'))).toBe(false)
      expect(backend.stats.rotatedCount).toBe(0)
      expect(backend.stats.logoutCount).toBe(0)
      expect(jumpTo).not.toHaveBeenCalled()
      expect(errorNotifies(notify)).toHaveLength(0)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '后端 B + 入口 %s：预检 DIRECT 分支跳过 2FA → 一步 session-mint 返回 MUST_ROTATE → 过期改密 → 登出重登',
    async (entry) => {
      const backend = createHeteroBackend()
      const params = makeHeteroFlowParams()
      const { host, jumpTo, notify } = mountFlow(entry, params, backend)

      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(host.querySelector(`input[name="${params.fieldNames.account}"]`) as HTMLInputElement, '13900000003')
      await typeInput(host.querySelector(`input[name="${params.fieldNames.secret}"]`) as HTMLInputElement, 'ExpiredKey!7')
      buttonByText(host, '异构预检提交钮')!.click()

      await vi.waitFor(() => expect(host.querySelector(`input[name="${params.fieldNames.newPwd}"]`)).toBeTruthy(), { timeout: 3000 })
      // DIRECT 分支未进入 2FA：发码/验码 0 调用，session-mint 只调 1 次（步骤数比 A 少）
      expect(urlsCalled(backend)).toEqual(['/v2-gateway/entry-inspect', '/v2-gateway/session-mint'])
      expect(callsFor(backend, '/v2-gateway/session-mint')[0]!.body).toEqual({ challengeId: 'CH-0003' })

      await typeInput(host.querySelector(`input[name="${params.fieldNames.newPwd}"]`) as HTMLInputElement, 'FreshRotated!9')
      buttonByText(host, '异构确认重置钮')!.click()

      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(jumpTo).toHaveBeenCalledWith('/v2/sign-in', expect.anything())
      expect(urlsCalled(backend)).toEqual([
        '/v2-gateway/entry-inspect',
        '/v2-gateway/session-mint',
        '/v2-gateway/secret-reset',
        '/v2-gateway/session-close',
      ])
      expect(callsFor(backend, '/v2-gateway/secret-reset')[0]!.body).toEqual({
        authId: 'AUTH-CH-0003',
        plainNext: 'FreshRotated!9',
      })
      expect(errorNotifies(notify)).toHaveLength(0)
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '后端 B + 入口 %s：异构数字业务失败码 errNo:4401 被协议 fetcher 拦截，后续 API 0 调用；子集开关结构断言一致',
    async (entry) => {
      const offParams = makeHeteroFlowParams({ secondStep: false, passwordChange: false, deviceConfirm: false })
      expect(stepWrapperValues(buildAuthFlowSchema(offParams))).toHaveLength(2)

      const backend = createHeteroBackend()
      const { host, jumpTo, notify } = mountFlow(entry, offParams, backend)
      await vi.waitFor(() => expect(host.querySelector(`input[name="${offParams.fieldNames.account}"]`)).toBeTruthy(), { timeout: 3000 })
      await typeInput(host.querySelector(`input[name="${offParams.fieldNames.account}"]`) as HTMLInputElement, '13000000000')
      await typeInput(host.querySelector(`input[name="${offParams.fieldNames.secret}"]`) as HTMLInputElement, 'RejectedKey')
      buttonByText(host, '异构预检提交钮')!.click()

      await vi.waitFor(() => expect(errorNotifies(notify).length).toBeGreaterThan(0), { timeout: 3000 })
      await flush(4)
      expect(urlsCalled(backend)).toEqual(['/v2-gateway/entry-inspect'])
      expect(host.textContent).not.toContain('异构会话已签发完成页')
      expect(host.querySelector(`input[name="${offParams.fieldNames.account}"]`)).toBeTruthy()
      expect(jumpTo).not.toHaveBeenCalled()
      assertClean(host)
    },
  )
})
