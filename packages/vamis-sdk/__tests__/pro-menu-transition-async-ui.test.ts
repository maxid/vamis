// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  PRO_RELOAD_MENUS_ACTION,
  provideProExtensions,
  registerProRenderers,
  type ProExtensionOptions,
} from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'

registerProRenderers()

const STORAGE_KEY = 'pro-mt-async-session'
const mounted: Array<{ app: App; host: HTMLElement }> = []
const origFetch = globalThis.fetch

type MenuNode = {
  key?: string
  title: string
  extend: {
    type: string
    routePath: string
    visibleFlag: boolean
    icon?: string
  }
  children?: MenuNode[]
}

let menuBackend: MenuNode[] = []
let menuCallCount = 0
const pageCallUrls: string[] = []

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

function defaultBusinessMenu(): MenuNode[] {
  return [
    { key: 'M_DASH', title: '工作台', extend: { type: '1', routePath: '/dashboard', visibleFlag: true, icon: 'fa fa-home' } },
    {
      key: 'M_PROJECT_LIST',
      title: '项目管理',
      extend: { type: '1', routePath: '/iot/project', visibleFlag: true },
      children: [
        { key: 'BTN_PROJ_ADD', title: '新建项目', extend: { type: '2', routePath: '', visibleFlag: true } },
        { key: 'M_PROJECT_DETAIL', title: '项目详情', extend: { type: '1', routePath: '/iot/project/detail', visibleFlag: false } },
        {
          key: 'M_IOT_SCENE',
          title: '项目管理',
          extend: { type: '3', routePath: '/iot/project', visibleFlag: false },
          children: [
            { key: 'M_COCKPIT', title: '项目驾驶舱', extend: { type: '1', routePath: '/iot/project/cockpit', visibleFlag: true } },
            { key: 'M_DEVICE', title: '设备管理', extend: { type: '1', routePath: '/iot/project/device', visibleFlag: true } },
            { key: 'M_PRODUCT', title: '产品管理', extend: { type: '1', routePath: '/iot/project/product', visibleFlag: true } },
          ],
        },
      ],
    },
    { key: 'M_SETTINGS', title: '平台设置', extend: { type: '1', routePath: '/settings', visibleFlag: true } },
  ]
}

function pageSchemaForCode(code: string): SchemaObject {
  if (code === 'M_PROJECT_LIST') {
    return {
      type: 'page',
      className: 'test-project-list-page',
      body: [
        { type: 'tpl', tpl: 'PROJECT_LIST_READY' },
        {
          type: 'button',
          label: '进入默认项目管理',
          actionType: 'link',
          url: '/iot/project/device',
          args: { params: { projectName: '默认项目' } },
          className: 'test-enter-scene-btn',
        } as SchemaObject,
      ],
    }
  }
  if (code === 'M_DEVICE') {
    return {
      type: 'page',
      className: 'test-device-page',
      body: [{ type: 'tpl', tpl: 'DEVICE_PAGE_ASYNC_READY' }],
    }
  }
  return {
    type: 'page',
    className: 'test-generic-page',
    body: [
      { type: 'tpl', tpl: `GENERIC_PAGE_READY_${code}` },
      {
        type: 'button',
        label: '测试重拉菜单',
        actionType: PRO_RELOAD_MENUS_ACTION,
        className: 'test-reload-menus-btn',
      } as SchemaObject,
    ],
  }
}

function installFetchMock() {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, window.location.origin)
    if (url.pathname === '/api/lcdp/menu/tree') {
      menuCallCount += 1
      return jsonEnvelope(clone(menuBackend))
    }
    if (url.pathname === '/api/lcdp/page-schema') {
      const code = String(url.searchParams.get('code') || '')
      pageCallUrls.push(`${code}${url.searchParams.get('_t') || ''}`)
      return jsonEnvelope(clone(pageSchemaForCode(code)))
    }
    return jsonEnvelope({})
  })
  globalThis.fetch = fn as unknown as typeof fetch
  window.fetch = fn as unknown as typeof fetch
  return fn
}

function jsonEnvelope(data: unknown): Response {
  return new Response(JSON.stringify({ code: 2000000, message: '成功', success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function flush(rounds = 5): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 25))
  }
}

async function mountAdmin(schema: SchemaObject, path = '/dashboard', ext?: ProExtensionOptions) {
  window.history.replaceState(window.history.state, '', path)
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'tok-mt', role: 'admin', name: 'admin' }))
  const Root = defineComponent({
    setup() {
      if (ext) provideProExtensions(ext)
      return () => h(VamisRoot, { schema: schema as never, locale: 'zh-CN' })
    },
  })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  mounted.push({ app, host })
  await flush(8)
  return host
}

function buildSchema(extra: Record<string, unknown> = {}): SchemaObject {
  return {
    type: 'pro-admin',
    storageKey: STORAGE_KEY,
    basePath: '',
    home: '/dashboard',
    loginRoutes: ['/login'],
    progressBar: true,
    apiEnvelope: {
      codeField: 'code',
      successCode: 2000000,
      successField: 'success',
      msgField: 'message',
      dataField: 'data',
    },
    menuApi: { method: 'post', url: '/api/lcdp/menu/tree', data: { async: false } },
    menuOptions: {
      format: 'tree',
      pageSchemaApi: '/api/lcdp/page-schema?code=${code}',
    },
    menuTransition: {
      condition: 'extend.type == "3"',
      titleExpr: '${query.projectName}',
    },
    ...extra,
  } as SchemaObject
}

beforeEach(() => {
  menuBackend = defaultBusinessMenu()
  menuCallCount = 0
  pageCallUrls.length = 0
  sessionStorage.clear()
  localStorage.clear()
  installFetchMock()
})

afterEach(() => {
  while (mounted.length) {
    const m = mounted.pop()!
    m.app.unmount()
    m.host.remove()
  }
  document.body.innerHTML = ''
  globalThis.fetch = origFetch
  window.fetch = origFetch
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('pro-admin menuApi + menuTransition + apiEnvelope 异步菜单与转场集成', () => {
  it('首屏按角色接口异步拉菜单、不含内联 schema；主菜单隐藏 type=3 转场容器但保留其子路由可达', async () => {
    const host = await mountAdmin(buildSchema(), '/dashboard')
    await vi.waitFor(() => expect(host.querySelector('.test-generic-page')?.textContent || '').toContain('GENERIC_PAGE_READY_M_DASH'), { timeout: 5000 })
    expect(menuCallCount).toBeGreaterThanOrEqual(1)
    // 页面经 schemaApi 按需拉取（URL 经 withReplaceFlag 带 _replace 参数，按 pathname 判断已拉过 M_DASH 且 M_DEVICE 未被预拉）
    expect(pageCallUrls.some((u) => u.startsWith('M_DASH'))).toBe(true)
    expect(pageCallUrls.some((u) => u.startsWith('M_DEVICE'))).toBe(false)

    const navPaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(navPaths).toContain('/dashboard')
    expect(navPaths).toContain('/iot/project')
    expect(navPaths).toContain('/settings')
    // type=3 容器（不在主菜单）与其子菜单不直接露出在主侧栏
    expect(navPaths).not.toContain('/iot/project/device')
    expect(host.querySelector('.vamis-pro-scene-header')).toBeNull()
    // 业务 extend 不泄漏到内层 app pages
    expect(host.innerHTML).not.toContain('M_IOT_SCENE')
  })

  it('行按钮进入转场：切场景子菜单、返回上级菜单、项目名标题、面包屑「项目管理 / 设备管理」与异步页加载；返回恢复主菜单', async () => {
    const host = await mountAdmin(buildSchema(), '/iot/project')
    await vi.waitFor(() => expect(host.textContent).toContain('PROJECT_LIST_READY'), { timeout: 5000 })
    expect(host.querySelector('.vamis-pro-scene-header')).toBeNull()

    const enterBtn = findButton(host, '进入默认项目管理')
    expect(enterBtn).toBeTruthy()
    enterBtn!.click()

    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(host.querySelector('.test-device-page')?.textContent || '').toContain('DEVICE_PAGE_ASYNC_READY'), { timeout: 5000 })

    const navPaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(navPaths).toContain('/iot/project/device')
    expect(navPaths).toContain('/iot/project/cockpit')
    expect(navPaths).not.toContain('/dashboard')
    expect(navPaths).not.toContain('/settings')

    const sceneHeaderText = host.querySelector('.vamis-pro-scene-header')?.textContent || ''
    expect(sceneHeaderText).toContain('返回上级菜单')
    expect(sceneHeaderText).toContain('默认项目')

    const breadcrumbText = [...host.querySelectorAll('.vamis-app__breadcrumb-item')].map((el) => el.textContent?.trim())
    expect(breadcrumbText.join(' ')).toContain('项目管理')
    expect(breadcrumbText.join(' ')).toContain('设备管理')
    expect(breadcrumbText.length).toBe(2)

    const backBtn = findButton(host, '返回上级菜单')
    expect(backBtn).toBeTruthy()
    backBtn!.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeNull(), { timeout: 5000 })
    await vi.waitFor(() => expect(host.querySelector('.test-project-list-page')).toBeTruthy(), { timeout: 5000 })
    const afterPaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(afterPaths).toContain('/dashboard')
    expect(afterPaths).not.toContain('/iot/project/device')
  })

  it('深链直达场景子路径初始即进转场', async () => {
    const host = await mountAdmin(buildSchema(), '/iot/project/cockpit')
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-scene-header')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(host.textContent).toContain('GENERIC_PAGE_READY_M_COCKPIT'), { timeout: 5000 })
    const navPaths = [...host.querySelectorAll('.vamis-app__aside [data-app-path]')].map((el) => el.getAttribute('data-app-path'))
    expect(navPaths).toContain('/iot/project/cockpit')
    expect(navPaths).toContain('/iot/project/device')
    expect(navPaths).not.toContain('/dashboard')
  })

  it('proReloadMenus 壳内聚动作点击后重新请求菜单接口并原地更新侧栏项', async () => {
    const host = await mountAdmin(buildSchema(), '/dashboard')
    await vi.waitFor(() => expect(host.querySelector('.test-generic-page')).toBeTruthy(), { timeout: 5000 })
    const beforeCalls = menuCallCount
    expect(host.querySelector('[data-app-path="/ops-board"]')).toBeNull()

    menuBackend.push({ key: 'M_OPS_BOARD', title: '新增运营看板', extend: { type: '1', routePath: '/ops-board', visibleFlag: true } })
    const reloadBtn = findButton(host, '测试重拉菜单')
    expect(reloadBtn).toBeTruthy()
    reloadBtn!.click()

    await vi.waitFor(() => expect(host.querySelector('[data-app-path="/ops-board"]')).toBeTruthy(), { timeout: 5000 })
    expect(menuCallCount).toBeGreaterThan(beforeCalls)
  })
})

function findButton(scope: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(text))
}
