import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import { embed } from '../src/embed'
import { createAdminApp } from '../../vamis-pro/src/layouts/admin'
import { compileLoginPage } from '../../vamis-pro/src/layouts/login'
import { compilePageLayout, type PageLayoutConfig } from '../../vamis-pro/src/layouts/page'
import { proLocalePack } from '../../vamis-pro/src/locale'

registerLocalePack(proLocalePack)

const mounted: Array<() => void> = []

afterEach(() => {
  while (mounted.length) mounted.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/')
})

function roundTrip(schema: unknown): SchemaObject {
  return JSON.parse(JSON.stringify(schema)) as SchemaObject
}

async function flush() {
  for (let i = 0; i < 4; i++) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
}

function mountVue(schema: SchemaObject) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(defineComponent({
    setup: () => () => h(VamisRoot, { schema }),
  }))
  app.use(createPinia())
  app.mount(host)
  mounted.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

function mountSdk(schema: SchemaObject) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const instance = embed(host, schema)
  mounted.push(() => {
    instance.unmount()
    host.remove()
  })
  return host
}

const frames: Array<{ layout: PageLayoutConfig['layout']; config: PageLayoutConfig; text: string }> = [
  { layout: 'list', config: { layout: 'list', title: '设备列表', body: { type: 'tpl', tpl: 'LIST_BODY' } }, text: 'LIST_BODY' },
  { layout: 'form', config: { layout: 'form', title: '编辑设备', body: { type: 'form', body: [{ type: 'input-text', name: 'name', label: '名称' }] } }, text: '名称' },
  { layout: 'detail', config: { layout: 'detail', title: '设备详情', data: { code: 'A10' }, items: [{ label: '编号', content: '${code}' }] }, text: 'A10' },
  { layout: 'dashboard', config: { layout: 'dashboard', title: '经营概览', metrics: [{ title: '订单', body: 'DASH_METRIC' }] }, text: 'DASH_METRIC' },
  { layout: 'result', config: { layout: 'result', kind: 'success', title: '提交完成' }, text: '提交完成' },
  { layout: 'exception', config: { layout: 'exception', kind: '404' }, text: '页面不存在' },
  { layout: 'page', config: { layout: 'page', title: '概览', body: { type: 'tpl', tpl: 'PAGE_BODY' } }, text: 'PAGE_BODY' },
  { layout: 'wizard', config: { layout: 'wizard', title: '分步', steps: [{ title: '身份', body: [{ type: 'input-text', name: 'name', label: '姓名' }] }] }, text: '身份' },
  { layout: 'split', config: { layout: 'split', title: '分栏', left: { type: 'tpl', tpl: 'SPLIT_LEFT' }, right: { type: 'tpl', tpl: 'SPLIT_RIGHT' } }, text: 'SPLIT_LEFT' },
  { layout: 'tree-table', config: { layout: 'tree-table', title: '组织', tree: { type: 'tpl', tpl: 'TREE_PANE' }, table: { type: 'tpl', tpl: 'TABLE_PANE' } }, text: 'TREE_PANE' },
  { layout: 'settings', config: { layout: 'settings', title: '设置', aside: { type: 'tpl', tpl: 'SETTINGS_NAV' }, body: { type: 'tpl', tpl: 'SETTINGS_BODY' } }, text: 'SETTINGS_NAV' },
  { layout: 'profile', config: { layout: 'profile', profile: { url: '/profile' }, password: { url: '/password' } }, text: '个人' },
]

describe('§9.7 布局外框序列化挂载', () => {
  it.each(frames)('$layout 序列化后可由 VamisRoot 与 embed 挂载', async ({ config, text }) => {
    const compiled = roundTrip(compilePageLayout(config))
    expect(compiled.type).toBe('page')
    const vueHost = mountVue(compiled)
    await flush()
    expect(vueHost.textContent).toContain(text)
    mounted.pop()?.()
    const sdkHost = mountSdk(compiled)
    await flush()
    expect(sdkHost.textContent).toContain(text)
  })

  it('登录外框序列化后不依赖生成函数即可挂载', async () => {
    const compiled = roundTrip(compileLoginPage({
      mode: 'password',
      api: '/api/auth/login',
      title: '密码登录',
      variant: 'center',
    }))
    expect(String(compiled.className)).toContain('vamis-login-shell--center')
    expect(String(compiled.bodyClassName)).toContain('vamis-login-shell__body')
    expect(String(compiled.bodyClassName)).not.toContain('min-h-screen')
    const host = mountSdk(compiled)
    await flush()
    expect(host.querySelector('.vamis-login-shell--center')).toBeTruthy()
    expect(host.querySelector('input[name="username"]')).toBeTruthy()
  })

  it('createAdminApp 序列化后仍是普通 app，embed 可打开工作台', async () => {
    const compiled = roundTrip(createAdminApp({
      brandName: '企业后台',
      mode: 'admin',
      layout: 'side',
      pages: [
        { label: '登录', url: '/login', schema: { mode: 'password', api: '/api/auth/login', title: '登录' } },
        { label: '工作台', url: '/dashboard', schema: { layout: 'dashboard', title: '工作台', metrics: [{ title: '订单', body: 'ADMIN_DASH' }] } },
      ],
    }))
    expect(compiled.type).toBe('app')
    expect(compiled.viewport).toBe(true)
    expect(compiled.layout).toBe('side')
    window.history.replaceState({}, '', '/index.html#/dashboard')
    const vueHost = mountVue(compiled)
    await flush()
    expect(vueHost.textContent).toContain('ADMIN_DASH')
    expect(vueHost.querySelector('[data-vamis-app]')?.getAttribute('data-app-layout')).toBe('side')
    mounted.pop()?.()
    const host = mountSdk(compiled)
    await flush()
    expect(host.textContent).toContain('ADMIN_DASH')
    expect(host.querySelector('[data-vamis-app]')?.getAttribute('data-app-layout')).toBe('side')
  })

  it('SDK 起步页只声明 operation，序列化后由 embed 调用登记方法且不发页面 URL', async () => {
    const compiled = roundTrip(createAdminApp({
      brandName: '订单中心',
      pages: [
        {
          label: '订单',
          url: '/orders',
          schema: {
            layout: 'list',
            title: '订单',
            body: {
              type: 'crud',
              api: { operation: 'orders.list' },
              columns: [{ name: 'orderNo', label: '订单号' }],
            },
          },
        },
      ],
    }))
    const encoded = JSON.stringify(compiled)
    expect(encoded).toContain('"operation":"orders.list"')
    expect(encoded).not.toMatch(/"url"\s*:\s*"\/api\//)

    const calls: string[] = []
    const host = document.createElement('div')
    document.body.appendChild(host)
    window.history.replaceState({}, '', '/index.html#/orders')
    const instance = embed(host, compiled, undefined, {
      operations: {
        'orders.list': async () => {
          calls.push('orders.list')
          return { status: 0, data: { items: [{ orderNo: 'SDK-ORDER' }], total: 1 } }
        },
      },
      fetcher: async () => {
        throw new Error('SDK starter must not call HTTP')
      },
    })
    mounted.push(() => {
      instance.unmount()
      host.remove()
    })
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 40))
    expect(calls).toContain('orders.list')
    expect(host.textContent).toContain('SDK-ORDER')
  })
})
