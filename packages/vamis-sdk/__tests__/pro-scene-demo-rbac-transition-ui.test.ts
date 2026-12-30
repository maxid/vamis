// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import { getSceneLogoutCalls } from '../../../playground/src/pro/server/scene-transition-mock'
import '../../../playground/src/register-pro-locales'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-scene-demo-session'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch

async function mountAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const router: Router = singletonRouter
  await router.push(path)
  await router.isReady()
  const app = createApp({ render() { return h(AppShell) } })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  apps.push({ app, host, router })
  await flushUi(6)
  return { host, app, router }
}

async function unmountAll() {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await nextTick()
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 25))
  }
}

function btnByText(scope: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim().includes(text))
}

function setNativeInput(input: HTMLInputElement, value: string) {
  const proto = Object.getPrototypeOf(input) as { value: unknown }
  const desc = Object.getOwnPropertyDescriptor(proto, 'value')
  if (desc?.set) desc.set.call(input, value)
  else input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function seedAdminSession() {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'scene-demo-token-admin', role: 'admin', name: '系统管理员' }))
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  resetProMock()
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
})

afterEach(async () => {
  await unmountAll()
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  sessionStorage.clear()
  resetProMock()
  vi.restoreAllMocks()
})

describe('/pro/scene-demo 三段式异步低码菜单 + 转场 + 菜单权限同源', () => {
  it('未登录跳转登录页，登录后按需拉菜单与项目列表 Schema；行按钮转场进项目专属侧栏并返回主菜单', { timeout: 45000 }, async () => {
    const { host } = await mountAt('/pro/scene-demo/iot/project')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/login'), { timeout: 8000 })
    const userInput = await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('input[name="username"]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 8000 })
    const pwdInput = host.querySelector<HTMLInputElement>('input[name="password"]')!
    setNativeInput(userInput, 'admin')
    setNativeInput(pwdInput, 'demo-admin-pwd')
    await flushUi(3)

    const loginBtn = btnByText(host, '登录')
    expect(loginBtn).toBeTruthy()
    loginBtn!.click()

    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/iot/project'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.scene-page-project-list')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.textContent || '').toContain('默认项目'), { timeout: 10000 })
    expect(host.textContent || '').not.toContain('code":2000000')

    // 主菜单可见顶级项；type=3 转场容器子项不直接出现在主侧栏
    const mainNavPaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(mainNavPaths).toContain('/index')
    expect(mainNavPaths).toContain('/iot/project')
    expect(mainNavPaths).not.toContain('/iot/project/device')
    // 后端菜单图标：语义 key 'icon-project' 经 iconMap 映射为 fa fa-layer-group，其余 fa-* 类名原样透传为 <i>，非内联 SVG 源码
    const pmNavIcon = host.querySelector('[data-app-path="/iot/project"] .vamis-app__nav-icon')
    expect(pmNavIcon?.tagName).toBe('I')
    expect(pmNavIcon?.classList.contains('fa-layer-group')).toBe(true)
    const thingNavIcon = host.querySelector('[data-app-path="/iot/thing"] .vamis-app__nav-icon')
    expect(thingNavIcon?.tagName).toBe('I')
    expect(thingNavIcon?.classList.contains('fa-cube')).toBe(true)

    // 点第一行「项目管理」按钮进入转场
    const enterBtn = host.querySelector<HTMLElement>('.scene-enter-project-btn button, button.scene-enter-project-btn') || btnByText(host, '项目管理')
    expect(enterBtn).toBeTruthy()
    // 精确定位行内「项目管理」按钮（避免点到左侧菜单的「项目管理」）
    const rowBtn = [...host.querySelectorAll<HTMLButtonElement>('.scene-project-crud button')].find((b) => (b.textContent || '').trim() === '项目管理')
    ;(rowBtn || enterBtn)!.click()

    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/iot/project/device'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.scene-page-device')).toBeTruthy(), { timeout: 10000 })

    const sceneNavPaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(sceneNavPaths).toContain('/iot/project/device')
    expect(sceneNavPaths).toContain('/iot/project/topic/mapping')
    expect(sceneNavPaths).not.toContain('/index')
    expect(sceneNavPaths).not.toContain('/iot/thing')

    const sceneHead = host.querySelector('.vamis-pro-scene-header')?.textContent || ''
    expect(sceneHead).toContain('返回上级菜单')
    expect(sceneHead).toContain('默认项目')
    // 场景标题图标同样来自后端菜单 extend.icon（转场容器下发 fa fa-project-diagram）
    expect(host.querySelector('.vamis-pro-scene-title-icon i, i.vamis-pro-scene-title-icon')?.classList.contains('fa-project-diagram')).toBe(true)

    const bcn = [...host.querySelectorAll('.vamis-app__breadcrumb-item')].map((el) => (el.textContent || '').trim())
    expect(bcn).toEqual(['项目管理', '设备管理'])

    // 点返回上级菜单 → 恢复平台主菜单与项目列表
    const back = btnByText(host, '返回上级菜单')!
    expect(back).toBeTruthy()
    back.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeNull(), { timeout: 10000 })
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/iot/project'), { timeout: 10000 })
    const restoredNav = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(restoredNav).toContain('/index')
    expect(restoredNav).not.toContain('/iot/project/device')
  })

  it('深链已登录直达项目内页直接呈现专属侧栏；菜单权限树与左侧同源、保存后当前角色左侧实时更新、切 viewer 角色预览生效', { timeout: 45000 }, async () => {
    seedAdminSession()
    const { host, router } = await mountAt('/pro/scene-demo/iot/project/cockpit?projectName=%E9%BB%98%E8%AE%A4%E9%A1%B9%E7%9B%AE')
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.vamis-pro-scene-header')?.textContent || '').toContain('默认项目')

    // 返回主菜单并进入「菜单权限管理」页
    btnByText(host, '返回上级菜单')!.click()
    await vi.waitFor(() => expect(host.querySelector('.scene-page-project-list')).toBeTruthy(), { timeout: 10000 })
    await router.push('/pro/scene-demo/system/menu-permission')
    await vi.waitFor(() => expect(host.querySelector('.scene-page-permission')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelectorAll('.scene-permission-tree [role="checkbox"]').length).toBeGreaterThan(5), { timeout: 10000 })

    // 权限树与主菜单同源同名：都含「物模型管理」「设备管理」目录源节点
    const treeLabels = [...host.querySelectorAll('.scene-permission-tree .vamis-tree__text')].map((el) => (el.textContent || '').trim())
    expect(treeLabels).toContain('物模型管理')
    expect(treeLabels).toContain('设备管理')
    // 授权菜单树体现菜单图标：类名透传 fa-microchip、iconMap 映射 icon-project→fa-layer-group、转场容器图标 fa-project-diagram
    const findPermLabels = (text: string) =>
      [...host.querySelectorAll<HTMLElement>('.scene-permission-tree .vamis-tree__label')]
        .filter((el) => el.querySelector('.vamis-tree__text')?.textContent?.trim() === text)
    expect(findPermLabels('设备管理').some((el) => el.querySelector('.vamis-tree__node-icon i.fa-microchip'))).toBe(true)
    const pmPermIcons = findPermLabels('项目管理')
      .map((el) => el.querySelector('.vamis-tree__node-icon i')?.className || '')
      .join(' ')
    expect(pmPermIcons).toContain('fa-layer-group')
    expect(pmPermIcons).toContain('fa-project-diagram')

    // 取消勾选「物模型管理」并保存 → 当前 admin 左侧主菜单实时不再出现「物模型管理」
    expect(host.querySelector('.vamis-app__aside [data-app-path="/iot/thing"]')).toBeTruthy()
    const tslLabel = [...host.querySelectorAll<HTMLElement>('.scene-permission-tree .vamis-tree__label')]
      .find((el) => el.querySelector('.vamis-tree__text')?.textContent?.trim() === '物模型管理')!
    tslLabel.querySelector<HTMLElement>('.vamis-tree__check')!.click()
    await flushUi(4)
    btnByText(host.querySelector('.scene-role-menu-form')!, '保存菜单权限')!.click()

    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/iot/thing"]')).toBeNull(), { timeout: 10000 })

    // 切到 viewer 角色预览：调用页内「以该角色进入系统预览」前先切下拉为目标角色 viewer
    const selectTrigger = host.querySelector('.scene-role-select .vamis-select__input') as HTMLElement | null
    expect(selectTrigger).toBeTruthy()
    selectTrigger!.click()
    await vi.waitFor(() => {
      const items = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')]
      expect(items.some((el) => (el.textContent || '').trim() === '访客用户（viewer）')).toBe(true)
    }, { timeout: 8000 })
    const opt = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')]
      .find((el) => (el.textContent || '').trim() === '访客用户（viewer）')!
    opt.click()
    await flushUi(5)
    btnByText(host, '以该角色进入系统预览')!.click()

    // 切到 viewer 后跳到项目列表，主菜单不再含「系统管理」，进场景后也不含未授权的「主题映射管理」
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/iot/project'), { timeout: 10000 })
    await vi.waitFor(() => {
      const paths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
      return paths.includes('/index') && !paths.includes('/system/menu-permission')
    }, { timeout: 10000 })

    const rowBtn = await vi.waitFor(() => {
      const b = [...host.querySelectorAll<HTMLButtonElement>('.scene-project-crud button')].find((el) => (el.textContent || '').trim() === '项目管理')
      expect(b).toBeTruthy()
      return b!
    }, { timeout: 10000 })
    rowBtn.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => {
      const paths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
      expect(paths).not.toContain('/iot/project/topic/mapping')
    }, { timeout: 10000 })
    const viewerScenePaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(viewerScenePaths).toContain('/iot/project/device')
    expect(viewerScenePaths).not.toContain('/iot/project/topic/mapping')

    // 后端数据接口鉴权：viewer 请求未授权菜单的页面 Schema 被 page-schema 接口拒绝（code 40301）
    const deniedRes = await window.fetch('/api/pro-mock/scene/page-schema?code=ROLE_MENU_PERMISSION', { headers: { Authorization: 'Bearer scene-demo-token-viewer' } })
    const deniedBody = await deniedRes.json() as { code: number; success: boolean }
    expect(deniedBody.code).toBe(40301)
    expect(deniedBody.success).toBe(false)
  })

  it('登录页默认预填账号密码可直接一键登录；顶栏用户下拉含角色切换与退出登录，proLogout 调后端 logoutUrl 清会话回登录页', { timeout: 45000 }, async () => {
    const { host } = await mountAt('/pro/scene-demo/login')
    const userInput = await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('input[name="username"]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    const pwdInput = host.querySelector<HTMLInputElement>('input[name="password"]')!
    expect(userInput.value).toBe('admin')
    expect(pwdInput.value).toBe('demo-admin-pwd')

    // 直接点登录（无需手填）
    const loginBtn = btnByText(host, '登录')!
    expect(loginBtn).toBeTruthy()
    loginBtn.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/iot/project'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.scene-header-account')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.scene-header-account')?.textContent || '').toContain('系统管理员')

    // 打开用户下拉点击退出登录
    const trigger = host.querySelector<HTMLButtonElement>('.scene-header-account > button') || host.querySelector<HTMLButtonElement>('.scene-header-account button')
    expect(trigger).toBeTruthy()
    trigger!.click()
    await flushUi(4)
    const logoutBtn = [...document.querySelectorAll<HTMLButtonElement>('button, a')].find((el) => el.textContent?.trim() === '退出登录') as HTMLButtonElement | undefined
    expect(logoutBtn, '退出登录菜单项存在').toBeTruthy()
    logoutBtn!.click()

    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/login'), { timeout: 10000 })
    await vi.waitFor(() => expect(sessionStorage.getItem(SESSION_KEY)).toBeNull(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.scene-permission-tree')).toBeNull(), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside')).toBeNull()

    // 后端 logoutUrl 确实收到 POST 且带原 Bearer token
    const calls = getSceneLogoutCalls()
    expect(calls.length).toBeGreaterThanOrEqual(1)
    expect(calls[calls.length - 1]!.authorization).toBe('Bearer scene-demo-token-admin')

    // 回到登录页默认账号密码仍在，可再次一键登录
    const userInput2 = await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('input[name="username"]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    expect(userInput2.value).toBe('admin')
    expect(host.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('demo-admin-pwd')
    btnByText(host, '登录')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/scene-demo/iot/project'), { timeout: 10000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('scene-demo-token-admin')
  })

  it('登录页提供返回文档站与返回宣传站入口，外层路由直达 / 与 /pro 不被 basePath 劫持', { timeout: 45000 }, async () => {
    const { host, router } = await mountAt('/pro/scene-demo/login')
    await vi.waitFor(() => expect(host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    const exactBtn = (text: string) =>
      [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === text)

    const landingBtn = exactBtn('返回宣传站')
    expect(landingBtn, '登录页返回宣传站按钮存在').toBeTruthy()
    expect(exactBtn('返回文档站'), '登录页返回文档站按钮存在').toBeTruthy()
    landingBtn!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro'), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/pro')
    await vi.waitFor(() => expect(host.querySelector('.scene-login-back-links')).toBeNull(), { timeout: 10000 })

    await router.push('/pro/scene-demo/login')
    await vi.waitFor(() => expect(host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    const docsBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === '返回文档站')!
    expect(docsBtn).toBeTruthy()
    docsBtn.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/'), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('壳内普通页与菜单转场态顶栏均常驻返回文档站/宣传站入口且点击直达站点根路径', { timeout: 45000 }, async () => {
    seedAdminSession()
    const { host, router } = await mountAt('/pro/scene-demo/iot/project')
    await vi.waitFor(() => expect(host.querySelector('.scene-project-crud')).toBeTruthy(), { timeout: 15000 })
    const exactBtn = (text: string) =>
      [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === text)

    expect(exactBtn('返回文档站')).toBeTruthy()
    expect(exactBtn('返回宣传站')).toBeTruthy()
    exactBtn('返回宣传站')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro'), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/pro')

    // 会话保持后回到场景页并进入项目转场侧栏，顶栏返回入口仍可用
    await router.push('/pro/scene-demo/iot/project')
    await vi.waitFor(() => expect(host.querySelector('.scene-enter-project-btn')).toBeTruthy(), { timeout: 15000 })
    host.querySelector<HTMLElement>('.scene-enter-project-btn button, button.scene-enter-project-btn')!.click()
    await vi.waitFor(() => expect(exactBtn('返回上级菜单')).toBeTruthy(), { timeout: 10000 })
    expect(exactBtn('返回文档站')).toBeTruthy()
    exactBtn('返回文档站')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/'), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/')
  })

})
