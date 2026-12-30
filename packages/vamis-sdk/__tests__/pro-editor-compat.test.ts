import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import {
  compileProLoginNode,
  compileProPageNode,
  compileProResourceNode,
} from '@maxid-open/vamis-pro/renderers'
import { applyRuntimeAppearance, type RuntimeAppearanceConfig } from '@maxid-open/vamis-core'

const origFetch = globalThis.fetch
const apps: Array<{ app: App; host: HTMLElement }> = []

beforeEach(() => {
  registerProRenderers()
  sessionStorage.clear()
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ status: 0, msg: '', data: { items: [], total: 0 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch
  window.fetch = globalThis.fetch
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await nextTick()
  globalThis.fetch = origFetch
  window.fetch = origFetch
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-accent')
  document.documentElement.classList.remove('dark')
  window.history.replaceState({}, '', '/')
  vi.restoreAllMocks()
})

async function flush(rounds = 10): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

describe('统一运行时外观与 Pro 运行时定位', () => {
  it('编译入口对 $$id / __editorPath / 画布占位项免疫且修复非 crudSpec 分支 idPrefix', () => {
    const page = compileProPageNode({
      type: 'pro-page',
      layout: 'split',
      $$id: 'u:x',
      __editorPath: '',
      left: { type: 'tpl', tpl: 'L' },
      right: { type: 'tpl', tpl: 'R' },
    })
    expect(page.type).toBe('page')
    expect(JSON.stringify(page)).not.toContain('$$id')

    const login = compileProLoginNode({
      type: 'pro-login',
      mode: 'password',
      api: '/api/auth/login',
      $$id: 'u:y',
      body: [{ type: 'tpl', __editorPlaceholder: true, tpl: '' }],
    } as never)
    expect(login).toBeTruthy()

    const res = compileProResourceNode({
      type: 'pro-resource',
      $$id: 'u:z',
      __editorPath: 'body.2',
      idPrefix: 'p',
      crudSpec: {
        resource: 'device',
        label: '设备',
        fields: [{ name: 'engine', label: '引擎', type: 'input-text' }],
        actions: { list: { url: '/api/mock2/sample', method: 'get' } },
      },
    } as never)
    expect(res).toBeTruthy()
    expect(JSON.stringify(res)).not.toContain('$$id')
    expect(JSON.stringify(res)).not.toContain('__editorPath')
  })

  it('applyRuntimeAppearance 只写传入 target 并可精确 undo，不碰 document.documentElement', () => {
    document.documentElement.setAttribute('data-theme', 'cxd')
    const el = document.createElement('div')
    el.setAttribute('data-theme', 'prev')
    document.body.appendChild(el)
    const undo = applyRuntimeAppearance(el, {
      pack: 'green',
      dark: true,
      density: 'comfortable',
      chromeRadius: 'round',
      brandColor: '#123456',
      cssVars: { '--custom-gap': '12px' },
    })
    expect(el.getAttribute('data-theme')).toBe('green')
    expect(el.getAttribute('data-accent')).toBe('green')
    expect(el.getAttribute('data-density')).toBe('comfortable')
    expect(el.getAttribute('data-vamis-radius')).toBe('round')
    expect(el.classList.contains('dark')).toBe(true)
    expect(el.style.getPropertyValue('--colors-brand-5')).toBe('#123456')
    expect(el.style.getPropertyValue('--custom-gap')).toBe('12px')
    expect(document.documentElement.getAttribute('data-theme')).toBe('cxd')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    undo()
    expect(el.getAttribute('data-theme')).toBe('prev')
    expect(el.classList.contains('dark')).toBe(false)
    expect(el.style.getPropertyValue('--custom-gap')).toBe('')
    el.remove()
  })

  it('VamisRoot 在非 app 根节点（page）上支持局部 appearance，不改全局 html，setAppearance 动态生效', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    let exposed: { setAppearance: (p: Partial<RuntimeAppearanceConfig>) => RuntimeAppearanceConfig } | null = null
    const app = createApp({
      render: () =>
        h(VamisRoot as never, {
          ref: (vm: unknown) => { exposed = vm as never },
          appearanceScope: 'local',
          schema: {
            type: 'page',
            title: '局部样式页',
            appearance: { pack: 'green', brandColor: '#112233' },
            body: [{ type: 'tpl', tpl: '页面内容' }],
          },
        }),
    }).use(createPinia())
    app.mount(host)
    apps.push({ app, host })
    await flush(8)

    const rootEl = host.querySelector<HTMLElement>('.vamis-root')!
    expect(rootEl).toBeTruthy()
    expect(rootEl.getAttribute('data-theme')).toBe('green')
    expect(rootEl.style.getPropertyValue('--colors-brand-5')).toBe('#112233')
    expect(document.documentElement.getAttribute('data-theme')).not.toBe('green')

    exposed!.setAppearance({ dark: true, cssVars: { '--custom-x': '7px' } })
    await flush(4)
    expect(rootEl.classList.contains('dark')).toBe(true)
    expect(rootEl.style.getPropertyValue('--custom-x')).toBe('7px')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('Schema 中的普通按钮可通过 actionType: setAppearance 切换当前实例主题，多实例互不串扰', async () => {
    const hostA = document.createElement('div')
    const hostB = document.createElement('div')
    document.body.append(hostA, hostB)
    const schemaA = {
      type: 'page',
      title: 'A',
      body: [
        {
          type: 'button',
          label: '切深色',
          actionType: 'setAppearance',
          args: { dark: true, pack: 'amber' },
        },
      ],
    }
    const appA = createApp({ render: () => h(VamisRoot as never, { schema: schemaA, appearanceScope: 'local' }) }).use(createPinia())
    const appB = createApp({
      render: () => h(VamisRoot as never, { schema: { type: 'page', title: 'B', body: [] }, appearanceScope: 'local' }),
    }).use(createPinia())
    appA.mount(hostA)
    appB.mount(hostB)
    apps.push({ app: appA, host: hostA }, { app: appB, host: hostB })
    await flush(10)

    const btn = Array.from(hostA.querySelectorAll('button')).find((b) => b.textContent?.includes('切深色'))!
    expect(btn).toBeTruthy()
    btn.click()
    await flush(6)
    const rootA = hostA.querySelector<HTMLElement>('.vamis-root')!
    const rootB = hostB.querySelector<HTMLElement>('.vamis-root')!
    expect(rootA.classList.contains('dark')).toBe(true)
    expect(rootA.getAttribute('data-theme')).toBe('amber')
    expect(rootB.classList.contains('dark')).toBe(false)
    expect(rootB.getAttribute('data-theme')).not.toBe('amber')
  })

  it('pro-admin 在 appearanceScope: local 时通过统一外观引擎局部生效，不改 document', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    document.documentElement.setAttribute('data-theme', 'cxd')
    const app = createApp({
      render: () =>
        h(VamisRoot as never, {
          appearanceScope: 'local',
          schema: {
            type: 'pro-admin',
            brandName: '局部壳',
            layout: 'side',
            appearance: { theme: 'green', dark: true, chromeRadius: 'round' },
            pages: [{ label: '首页', url: '/home', schema: { type: 'page', title: '首页', body: [{ type: 'tpl', tpl: '正文' }] } }],
          },
        }),
    }).use(createPinia())
    app.mount(host)
    apps.push({ app, host })
    await flush(14)

    const scope = host.querySelector<HTMLElement>('[data-pro-local-theme]')
    expect(scope).toBeTruthy()
    expect(scope!.getAttribute('data-theme')).toBe('green')
    expect(scope!.classList.contains('dark')).toBe(true)
    expect(scope!.getAttribute('data-vamis-radius')).toBe('round')
    expect(document.documentElement.getAttribute('data-theme')).toBe('cxd')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
