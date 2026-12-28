import { describe, expect, it } from 'vitest'
import { compileProLoginNode, compileProPageNode, compileProResourceNode } from '../src/renderers/compile'
import {
  collectProLoginRouteUrls,
  inferProLoginEndpoints,
  normalizeProAdminPages,
  normalizeProRouteSchema,
} from '../src/renderers/routes'

describe('Pro Schema Type 路由规范化纯函数', () => {
  it('无 type 的登录/页面/资源配置分别映射为 pro-login / pro-page / pro-resource，已有 type 原样保留', () => {
    expect(normalizeProRouteSchema({ layout: 'login', variant: 'center' })).toMatchObject({ type: 'pro-login', variant: 'center' })
    expect(normalizeProRouteSchema({ mode: 'sms', api: '/api/sms' })).toMatchObject({ type: 'pro-login' })
    expect(normalizeProRouteSchema({ panel: { type: 'form', body: [] } }, { routeUrl: '/login' })).toMatchObject({ type: 'pro-login' })
    expect(normalizeProRouteSchema({ layout: 'exception', kind: '403' })).toMatchObject({ type: 'pro-page' })
    expect(normalizeProRouteSchema({ mode: 'resource', resource: 'Order' })).toMatchObject({ type: 'pro-resource' })
    expect(normalizeProRouteSchema({ pattern: 'resource-management', version: 1 })).toMatchObject({ type: 'pro-resource' })

    const native = { type: 'page', body: 'hi' }
    const normalized = normalizeProRouteSchema(native) as Record<string, unknown>
    expect(normalized).toEqual(native)
    expect(normalized).not.toBe(native)
  })

  it('normalizeProAdminPages 递归 children、为登录节点补 bare/visible 且不覆盖显式声明、不改入参', () => {
    const input = [
      { label: '业务', children: [
        { label: '订单', url: '/orders', schema: { layout: 'list', body: { type: 'crud' } } },
        { label: '登录', url: '/login', visible: true, schema: { mode: 'password', api: '/api/auth/login' } },
      ] },
    ]
    const out = normalizeProAdminPages(input) as Array<Record<string, unknown>>
    const group = out[0]
    const children = group.children as Array<Record<string, unknown>>
    expect(children[0].schema).toMatchObject({ type: 'pro-page', layout: 'list' })
    expect(children[0].bare).toBeUndefined()
    expect(children[1].schema).toMatchObject({ type: 'pro-login' })
    expect(children[1].bare).toBe(true)
    expect(children[1].visible).toBe(true)
    expect((input[0] as { children: Array<Record<string, unknown>> }).children[1].schema).not.toHaveProperty('type')
  })

  it('collectProLoginRouteUrls 与 inferProLoginEndpoints 只收集登录表单提交接口，排除发码与滑块接口', () => {
    const pages = [
      { label: '工作台', url: '/dashboard', schema: { type: 'page' } },
      { label: '密码登录', url: '/login', schema: {
        type: 'pro-login', mode: 'password', api: '/api/auth/login',
        slider: { challengeApi: '/api/slider/c', verifyApi: '/api/slider/v' },
      } },
      { label: '自定义登录', url: '/custom', schema: {
        type: 'pro-login',
        panel: {
          type: 'form',
          api: { method: 'post', url: '/api/auth/custom-login?source=web' },
          body: [
            { type: 'button', actionType: 'ajax', api: '/api/sms/send' },
            { type: 'submit' },
          ],
        },
      } },
    ]
    expect(collectProLoginRouteUrls(pages)).toEqual(['/login', '/custom'])
    const endpoints = inferProLoginEndpoints(pages)
    expect(endpoints).toContain('/api/auth/login')
    expect(endpoints).toContain('/api/auth/custom-login')
    expect(endpoints).not.toContain('/api/sms/send')
    expect(endpoints).not.toContain('/api/slider/c')
    expect(endpoints).not.toContain('/api/slider/v')
  })
})

describe('Pro 渲染器内部编译函数', () => {
  it('compileProLoginNode 剥离 type 后生成 vamis-login-shell 并合并 className', () => {
    const schema = compileProLoginNode({
      type: 'pro-login',
      layout: 'login',
      variant: 'center',
      className: 'my-login',
      loginRoutes: ['/login'],
      panel: { type: 'form', body: [{ type: 'input-text', name: 'u' }] },
    })
    expect(String(schema.className)).toContain('vamis-login-shell')
    expect(String(schema.className)).toContain('my-login')
    expect(schema.type).toBe('container')
  })

  it('compileProPageNode 支持 list 布局与 className 透传，mode=resource 也可编译', () => {
    const list = compileProPageNode({
      type: 'pro-page',
      layout: 'list',
      title: '订单列表',
      query: { type: 'form', body: [{ type: 'input-text', name: 'kw' }] },
      body: { type: 'crud', columns: [{ name: 'id' }] },
      className: 'order-list-page',
    })
    expect(list.type).toBe('page')
    expect(String(list.className)).toContain('order-list-page')

    const resource = compileProPageNode({
      type: 'pro-page',
      mode: 'resource',
      resource: 'Order',
      title: '订单',
      list: { columns: ['id'], url: '/api/orders' },
    })
    expect(resource.type).toBeTruthy()
  })

  it('compileProResourceNode 支持 mode: resource 与 pattern + binding，缺 binding 抛明确错误', () => {
    const cfg = compileProResourceNode({
      type: 'pro-resource',
      mode: 'resource',
      resource: 'Device',
      title: '设备',
      list: { columns: ['serial'], url: '/api/devices' },
    })
    expect(cfg.type).toBeTruthy()

    const viaPattern = compileProResourceNode({
      type: 'pro-resource',
      pattern: 'resource-management',
      version: 1,
      resource: 'Device',
      list: { columns: ['serial'] },
      binding: {
        resource: 'Device',
        title: '设备',
        fields: { serial: '序列号' },
        operations: { list: { method: 'get', url: '/api/devices' } },
        labels: {},
      },
    })
    expect(viaPattern.type).toBeTruthy()

    expect(() => compileProResourceNode({
      type: 'pro-resource',
      pattern: 'resource-management',
      version: 1,
      resource: 'Device',
      list: { columns: ['serial'] },
    })).toThrow('PRO_RESOURCE_BINDING_REQUIRED')
  })
})
