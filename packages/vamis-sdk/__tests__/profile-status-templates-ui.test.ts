import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, registerLocalePack, type ApiObject, type SchemaObject } from '@maxid-open/vamis-core'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import selfSourceText from './profile-status-templates-ui.test.ts?raw'
import { embed, type EmbedEnv } from '../src/embed'
import {
  createExceptionPageTemplate,
  createProfilePageTemplate,
  createResultTemplate,
  createSocialSsoButtonFragment,
} from '../../vamis-pro/src/presets/profile-status'
import { proLocalePack } from '../../vamis-pro/src/locale'

registerLocalePack(proLocalePack)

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
  const n = Math.max(1, Math.min(rounds, 5))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 4; j++) await nextTick()
    await new Promise((r) => setTimeout(r, 15))
  }
  for (let j = 0; j < 4; j++) await nextTick()
}

function roundTrip(schema: unknown): SchemaObject {
  return JSON.parse(JSON.stringify(schema)) as SchemaObject
}

function mountRuntime(
  entry: 'vue' | 'sdk',
  schema: SchemaObject,
  env: {
    fetcher: Fetcher
    notify?: (type: string, msg: string) => void
    jumpTo?: (to: string, opts?: unknown) => void
  },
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

function assertNoRendererIssues(host: HTMLElement) {
  expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
  expect(host.querySelector('.vamis-renderer-error')).toBeNull()
  expect(host.querySelector('iframe')).toBeNull()
}

describe('社交SSO、Profile/改密与异常/结果模板纯 JSON 双入口验收', () => {
  it('测试源码不依赖 Pro 生成包裸包导入（只用纯函数产出的 JSON）', () => {
    const forbidden = ['@maxid-open', 'vamis-pro'].join('/')
    expect(selfSourceText).not.toContain(forbidden)
  })

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：社交/SSO 按钮片段直接挂载为节点列表，点击经宿主 jumpTo 跳转对应参数 URL，零 iframe 与未知占位',
    async (entry) => {
      const fragment = createSocialSsoButtonFragment([
        { label: '外部身份源甲', url: 'https://idp-alpha.example.org/authorize?client_id=alpha' },
        { label: '内部联邦入口乙', url: '/sso/federation/beta' },
        { label: '带图标身份源丙', url: 'https://idp-gamma.example.com/login', icon: 'fa fa-link' },
      ], { block: false })
      const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: {} }))
      const jumpTo = vi.fn()
      const host = mountRuntime(
        entry,
        roundTrip({ type: 'page', body: fragment }),
        { fetcher, jumpTo },
      )
      await vi.waitFor(() => expect(buttonByText(host, '内部联邦入口乙')).toBeTruthy(), { timeout: 3000 })
      assertNoRendererIssues(host)
      expect(buttonByText(host, '外部身份源甲')).toBeTruthy()
      expect(buttonByText(host, '带图标身份源丙')).toBeTruthy()

      buttonByText(host, '内部联邦入口乙')!.click()
      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(jumpTo).toHaveBeenCalledWith('/sso/federation/beta', expect.anything())

      buttonByText(host, '外部身份源甲')!.click()
      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(2), { timeout: 3000 })
      expect(String(jumpTo.mock.calls[1]![0])).toContain('https://idp-alpha.example.org/authorize?client_id=alpha')
      expect(fetcher).not.toHaveBeenCalled()
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：Profile initApi 回填资料、保存映射白名单、改密校验拦截与改密成功登出重登全链跑通',
    async (entry) => {
      const schema = createProfilePageTemplate({
        profile: {
          url: '/acct/p/save',
          initUrl: '/acct/p/detail',
          method: 'post',
          fieldMapping: { displayName: 'nickName', email: 'mailAddr', bio: 'bioText' },
          fields: [
            { name: 'displayName', label: '资料昵称标签' },
            { name: 'email', label: '资料邮箱标签', inputType: 'input-email' },
            { name: 'bio', label: '资料简介标签', inputType: 'textarea' },
          ],
          labels: { title: '资料卡片标题', submit: '保存资料按钮' },
        },
        password: {
          url: '/acct/p/change-pwd',
          fieldMapping: { oldPassword: 'prevPwd', newPassword: 'newPwd', confirmPassword: 'confirmPwd' },
          labels: {
            title: '安全改密标题',
            oldPassword: '当前口令标签',
            newPassword: '新设口令标签',
            confirmPassword: '再输新口令标签',
            submit: '确认更换口令按钮',
          },
          onSuccessRelogin: { logoutUrl: '/acct/p/logout', loginUrl: '/sign-in/relogin' },
        },
      })

      const order: string[] = []
      const fetcher = vi.fn(async (api: ApiObject) => {
        const url = String(api.url || '')
        if (url === '/acct/p/detail') {
          order.push('init-detail')
          return { status: 0, msg: '', data: { displayName: '初始昵称', email: 'first@example.test', bio: '初始签名' } }
        }
        if (url === '/acct/p/save') {
          order.push('save-profile')
          return { status: 0, msg: '', data: {} }
        }
        if (url === '/acct/p/change-pwd') {
          order.push('change-pwd')
          return { status: 0, msg: '', data: {} }
        }
        if (url === '/acct/p/logout') {
          order.push('logout')
          return { status: 0, msg: '', data: {} }
        }
        return { status: 404, msg: 'unknown url', data: {} }
      })
      const jumpTo = vi.fn((to: string) => {
        order.push('jump:' + to)
      })
      const notify = vi.fn()
      const host = mountRuntime(entry, roundTrip(schema), { fetcher, notify, jumpTo })

      // initApi 回填三个资料字段
      await vi.waitFor(
        () => {
          const el = host.querySelector('input[name="displayName"]') as HTMLInputElement | null
          expect(el?.value).toBe('初始昵称')
        },
        { timeout: 3000 },
      )
      expect((host.querySelector('input[name="email"]') as HTMLInputElement).value).toBe('first@example.test')
      expect(host.querySelector<HTMLTextAreaElement>('textarea[name="bio"]')?.value).toBe('初始签名')
      assertNoRendererIssues(host)
      for (const t of ['资料卡片标题', '安全改密标题', '资料昵称标签', '当前口令标签', '确认更换口令按钮']) {
        expect(host.textContent).toContain(t)
      }

      // 修改资料保存：api.data 映射后的目标键名（nickName/mailAddr/bioText），不泄露内部 name
      await typeInput(host.querySelector('input[name="displayName"]') as HTMLInputElement, '改后昵称')
      buttonByText(host, '保存资料按钮')!.click()
      await vi.waitFor(() => expect(callsTo(fetcher, '/acct/p/save')).toHaveLength(1), { timeout: 3000 })
      const saveBody = (callsTo(fetcher, '/acct/p/save')[0]![0] as ApiObject).data as Record<string, unknown>
      expect(saveBody.nickName).toBe('改后昵称')
      expect(saveBody.mailAddr).toBe('first@example.test')
      expect(saveBody.bioText).toBe('初始签名')
      expect(Object.keys(saveBody).sort()).toEqual(['bioText', 'mailAddr', 'nickName'])

      // 改密空表单直接提交：本地 required 拦截，不发改密请求也不登出
      buttonByText(host, '确认更换口令按钮')!.click()
      await flush(4)
      expect(callsTo(fetcher, '/acct/p/change-pwd')).toHaveLength(0)
      expect(callsTo(fetcher, '/acct/p/logout')).toHaveLength(0)
      expect(jumpTo).not.toHaveBeenCalled()

      const pwInputs = host.querySelectorAll<HTMLInputElement>('input[type="password"]')
      expect(pwInputs.length).toBe(3)
      const byName = (n: string) => host.querySelector(`input[name="${n}"]`) as HTMLInputElement
      await typeInput(byName('oldPassword'), 'OldPlain!1')
      await typeInput(byName('newPassword'), 'NewPlain!2')
      await typeInput(byName('confirmPassword'), 'NewPlain!2')
      buttonByText(host, '确认更换口令按钮')!.click()

      await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
      expect(jumpTo).toHaveBeenCalledWith('/sign-in/relogin', expect.anything())
      expect(order.slice(-3)).toEqual(['change-pwd', 'logout', 'jump:/sign-in/relogin'])
      const pwdBody = (callsTo(fetcher, '/acct/p/change-pwd')[0]![0] as ApiObject).data as Record<string, unknown>
      expect(pwdBody).toEqual({ prevPwd: 'OldPlain!1', newPwd: 'NewPlain!2', confirmPwd: 'NewPlain!2' })
      expect(JSON.stringify(pwdBody)).not.toContain('oldPassword')
      // 改密登录 URL 不携带口令
      expect(String(jumpTo.mock.calls[0]![0])).not.toContain('NewPlain')
    },
  )

  it.each(['vue', 'sdk'] as const)(
    '入口 %s：403/404/500 异常模板与四种结果模板纯 JSON 渲染齐全、按钮跳转与文案正确',
    async (entry) => {
      const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: {} }))
      for (const kind of ['403', '404', '500'] as const) {
        const jumpTo = vi.fn()
        const schema = createExceptionPageTemplate({
          kind,
          title: `异常标题${kind}`,
          description: `异常说明${kind}`,
          homeUrl: `/go-home/${kind}`,
          homeLabel: `回首页${kind}`,
        })
        const host = mountRuntime(entry, roundTrip(schema), { fetcher, jumpTo })
        await vi.waitFor(() => expect(host.textContent).toContain(`异常说明${kind}`), { timeout: 3000 })
        assertNoRendererIssues(host)
        expect(host.textContent).toContain(`异常标题${kind}`)
        expect(host.querySelector(`.vamis-exception-page--${kind}`)).toBeTruthy()
        buttonByText(host, `回首页${kind}`)!.click()
        await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1), { timeout: 3000 })
        expect(jumpTo).toHaveBeenCalledWith(`/go-home/${kind}`, expect.anything())
      }

      const resultJump = vi.fn()
      const resultHost = mountRuntime(entry, roundTrip(createResultTemplate({
        kind: 'success',
        title: '结果标题-成功',
        description: '结果描述-已完成全部步骤',
        actions: [{ label: '查看结果明细', url: '/result/detail/9', primary: true }],
      })), { fetcher, jumpTo: resultJump })
      await vi.waitFor(() => expect(resultHost.textContent).toContain('结果标题-成功'), { timeout: 3000 })
      assertNoRendererIssues(resultHost)
      buttonByText(resultHost, '查看结果明细')!.click()
      await vi.waitFor(() => expect(resultJump).toHaveBeenCalledWith('/result/detail/9', expect.anything()), { timeout: 3000 })

      const errorResultHost = mountRuntime(entry, roundTrip(createResultTemplate({ kind: 'error' })), { fetcher })
      await vi.waitFor(() => expect(errorResultHost.textContent).toContain('操作失败'), { timeout: 3000 })
      assertNoRendererIssues(errorResultHost)
    },
  )
})
