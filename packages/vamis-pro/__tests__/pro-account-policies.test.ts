import { describe, expect, it, vi } from 'vitest'
import { compileProLoginNode } from '../src/renderers/compile'
import { inferProFormEndpointsForRoute } from '../src/renderers/routes'
import { joinBasePath, normalizeBasePath, stripBasePath, stripBasePathLocation } from '../src/path-prefix'
import {
  buildRememberedPayload,
  enhanceLoginFormsForRememberAccount,
  normalizeRememberAccountConfig,
  pickRememberedPrefill,
} from '../src/remember-account'
import { createMustChangePasswordController } from '../src/must-change-password'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, String(v)) },
    removeItem: (k: string) => { map.delete(k) },
    dump: () => Object.fromEntries(map),
  }
}

const flushMicrotasks = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve()
}

describe('basePath 内外路径换算纯函数', () => {
  it('normalize / join / strip 幂等且保留 query、不碰外部链接与锚点', () => {
    expect(normalizeBasePath('')).toBe('')
    expect(normalizeBasePath('/')).toBe('')
    expect(normalizeBasePath('admin/')).toBe('/admin')
    expect(normalizeBasePath('/admin/v2/')).toBe('/admin/v2')

    expect(joinBasePath('/admin', '/orders?page=2')).toBe('/admin/orders?page=2')
    expect(joinBasePath('/admin', '/admin/orders')).toBe('/admin/orders')
    expect(joinBasePath('/admin', 'orders')).toBe('/admin/orders')
    expect(joinBasePath('/admin', '#/orders')).toBe('/admin/orders')
    expect(joinBasePath('/admin', '#anchor')).toBe('#anchor')
    expect(joinBasePath('/admin', 'https://example.org/x')).toBe('https://example.org/x')
    expect(joinBasePath('/admin', '//cdn.example.org/x')).toBe('//cdn.example.org/x')
    expect(joinBasePath('', '/orders')).toBe('/orders')

    expect(stripBasePath('/admin', '/admin/orders')).toBe('/orders')
    expect(stripBasePath('/admin', '/admin')).toBe('/')
    expect(stripBasePath('/admin', '/other/x')).toBe('/other/x')
    expect(stripBasePathLocation('/admin', { pathname: '/admin', search: 'a=1', hash: '#/foo' }, '/dashboard')).toEqual({
      pathname: '/dashboard',
      search: '?a=1',
      hash: '',
    })
  })
})

describe('rememberAccount 纯逻辑（防存密码、字段白名单、表单事件挂载）', () => {
  it('配置规范化与回填/保存载荷只包含账号字段', () => {
    expect(normalizeRememberAccountConfig(undefined)).toBeNull()
    expect(normalizeRememberAccountConfig(false)).toBeNull()
    const cfg = normalizeRememberAccountConfig({ fields: ['phone', 'phone', ''], storage: 'sessionStorage' }, { basePath: '/admin' })!
    expect(cfg).toEqual({
      fields: ['phone'],
      checkboxName: 'rememberMe',
      storageKey: 'vamis-pro-remember-account:/admin',
      autoCheckbox: true,
      storage: 'sessionStorage',
    })

    const payload = buildRememberedPayload(['username', 'phone'], ['alice', '   '])
    expect(payload).toEqual({ username: 'alice' })
    expect(JSON.stringify(payload)).not.toContain('password')
    expect(pickRememberedPrefill(payload, ['username'], 'rememberMe')).toEqual({ username: 'alice', rememberMe: true })
    expect(pickRememberedPrefill({ username: '' }, ['username'], 'rememberMe')).toEqual({})
  })

  it('编译后挂载：不重复插勾选框、不碰非登录切步表单、input 映射绝不包含密码字段', () => {
    const pwdCompiled = compileProLoginNode({ type: 'pro-login', mode: 'password', api: '/api/login', remember: { show: true } })
    const pwdPlans = enhanceLoginFormsForRememberAccount(pwdCompiled, {
      checkboxName: 'rememberMe',
      autoCheckbox: true,
      loginEndpoints: ['/api/login'],
      handlerKeyFor: (i) => `h_${i}`,
    })
    expect(pwdPlans).toHaveLength(1)
    expect(pwdPlans[0].fields).toEqual(['username'])
    const forms: Array<Record<string, unknown>> = []
    const scan = (n: unknown) => {
      if (Array.isArray(n)) return n.forEach(scan)
      if (n && typeof n === 'object') {
        const o = n as Record<string, unknown>
        if (o.type === 'form') forms.push(o)
        Object.values(o).forEach(scan)
      }
    }
    scan(pwdCompiled)
    const submitActions = (forms[0].onEvent as Record<string, { actions: Array<Record<string, unknown>> }>).submit.actions
    const invoke = submitActions.find((a) => a.actionType === 'invoke')!
    expect(JSON.stringify(invoke.input)).not.toContain('password')
    expect(invoke.input).toHaveProperty('f0', '${username}')
    // 已有 rememberMe 勾选框时不重复插入
    const boxes = JSON.stringify(forms[0].body).match(/"name":"rememberMe"/g) || []
    expect(boxes).toHaveLength(1)

    // 多步 verify：第一步本地切步表单（无 api）不插勾选框、不持久化；第二步登录接口表单才挂载
    const verifyCompiled = compileProLoginNode({ type: 'pro-login', mode: 'verify', api: '/api/2fa' })
    const verifyPlans = enhanceLoginFormsForRememberAccount(verifyCompiled, {
      checkboxName: 'rememberMe',
      autoCheckbox: true,
      loginEndpoints: ['/api/2fa'],
      handlerKeyFor: (i) => `v_${i}`,
    })
    expect(verifyPlans).toHaveLength(1)
  })
})

describe('mustChangePassword 控制器纯逻辑', () => {
  function makeController(overrides: Partial<Parameters<typeof createMustChangePasswordController>[0]> = {}) {
    const storage = memoryStorage()
    let inner = { pathname: '/login', search: '' }
    const navigations: string[] = []
    const auth = { value: false }
    const ctl = createMustChangePasswordController({
      config: { field: 'mustChangePassword', url: '/change-password' },
      sessionStorageKey: 'app-session',
      loginEndpoints: ['/api/login'],
      getPasswordEndpoints: () => ['/api/password'],
      isAuthenticated: () => auth.value,
      isLoginPath: (p) => p === '/login',
      getInnerLocation: () => inner,
      replaceInner: (to) => {
        navigations.push(to)
        const [p, q] = to.split('?')
        inner = { pathname: p, search: q ? `?${q}` : '' }
      },
      home: '/dashboard',
      storage,
      ...overrides,
    })
    return { ctl, storage, navigations, auth, setInner: (p: string, s = '') => { inner = { pathname: p, search: s } } }
  }

  it('登录响应布尔标记驱动强制改密、刷新标记持久化、改密成功跳回原目标并防开放跳转', async () => {
    const m = makeController()
    m.auth.value = true
    m.setInner('/login', '')
    await m.ctl.interceptor({ token: 't1', mustChangePassword: true }, { data: {} }, { url: '/api/login' }, {})
    expect(m.ctl.pending()).toBe(true)
    expect(m.storage.getItem('app-session:must-change-password')).toBe('1')
    await flushMicrotasks()
    expect(m.navigations.at(-1)).toContain('/change-password')

    // 模拟刷新（用同一 storage 新建控制器）：pending 恢复且守卫拦截 /orders
    const m2 = makeController({ storage: m.storage })
    m2.auth.value = true
    m2.setInner('/orders', '?page=2')
    expect(m2.ctl.guard()).toBe(false)
    expect(m2.navigations.at(-1)).toBe(`/change-password?redirect=${encodeURIComponent('/orders?page=2')}`)

    // 改密成功：清标记并跳回 redirect 原目标
    m2.setInner('/change-password', `?redirect=${encodeURIComponent('/orders?page=2')}`)
    await m2.ctl.interceptor({ ok: true }, { data: {} }, { url: '/api/password' }, {})
    expect(m2.ctl.pending()).toBe(false)
    expect(m.storage.getItem('app-session:must-change-password')).toBeNull()
    await flushMicrotasks()
    expect(m2.navigations.at(-1)).toBe('/orders?page=2')

    // 开放跳转防护：外站 redirect 一律回退 home
    m2.ctl.setPending(true)
    m2.setInner('/change-password', '?redirect=https%3A%2F%2Fevil.example.com')
    await m2.ctl.interceptor({ ok: true }, { data: {} }, { url: '/api/password' }, {})
    await flushMicrotasks()
    expect(m2.navigations.at(-1)).toBe('/dashboard')

    // 未登录时守卫不介入（交给登录守卫）
    m2.ctl.setPending(true)
    m2.auth.value = false
    expect(m2.ctl.guard()).toBe(true)
  })

  it('会话拦截器先消费 redirect 参数并先跳目标页时，仍记录原目标并在改密后回跳', async () => {
    // 时序 A：URL 仍带 redirect（会话尚未跳或只清了 query）
    const m = makeController()
    m.auth.value = true
    m.setInner('/login', `?redirect=${encodeURIComponent('/orders?page=3')}`)
    await m.ctl.interceptor({ token: 't', mustChangePassword: true }, { data: {} }, { url: '/api/login' }, {})
    await flushMicrotasks()
    // 会话已消费 redirect（模拟会话跳转到 /orders 之前 microtask 执行，URL 变为 /orders 或留在改密页无 query）
    expect(m.navigations.at(-1)).toBe(`/change-password?redirect=${encodeURIComponent('/orders?page=3')}`)

    // 时序 B：会话拦截器在同一轮同步先 replaceInner('/orders')，mcp 拦截器后执行且 microtask 再跳改密页
    m.ctl.clear()
    m.setInner('/login', `?redirect=${encodeURIComponent('/orders?page=3')}`)
    // 模拟排在 mcp 前面的会话捕获拦截器：立即同步跳转原目标并消费掉 URL 上的 redirect
    m.setInner('/orders', '?page=3')
    await m.ctl.interceptor({ token: 't', mustChangePassword: true }, { data: {} }, { url: '/api/login' }, {})
    await flushMicrotasks()
    expect(m.navigations.at(-1)).toBe(`/change-password?redirect=${encodeURIComponent('/orders?page=3')}`)

    // 改密提交后即使 URL 上 redirect 被二次清理，仍回 pendingReturnTo
    m.setInner('/change-password', '')
    await m.ctl.interceptor({ ok: true }, { data: {} }, { url: '/api/password' }, {})
    await flushMicrotasks()
    expect(m.navigations.at(-1)).toBe('/orders?page=3')
    expect(m.ctl.pending()).toBe(false)
  })

  it('支持点路径字段与 hooks 自定义判定覆盖，strict 模式拦截非待改密访问改密页', async () => {
    const onChange = vi.fn()
    const m = makeController({
      config: { field: 'auth.requirePwd', url: '/reset', strict: true },
      onChange,
    })
    m.auth.value = true
    await m.ctl.interceptor({ auth: { requirePwd: true } }, { data: {} }, { url: '/api/login' }, {})
    expect(m.ctl.pending()).toBe(true)
    expect(onChange).toHaveBeenCalledWith(true)

    // evaluate 覆盖：改密响应返回 false 表示后端要求再次验证（不清除标记）
    const custom = makeController({
      config: { url: '/reset', endpoints: ['/api/reset'], strict: true },
      evaluate: (payload, info) => {
        if (info.kind === 'login') return (payload as Record<string, unknown>).customFlag === 'YES'
        if (info.kind === 'password') return (payload as Record<string, unknown>).next === true
        return undefined
      },
    })
    custom.auth.value = true
    await custom.ctl.interceptor({ customFlag: 'YES', mustChangePassword: false }, { data: {} }, { url: '/api/login' }, {})
    expect(custom.ctl.pending()).toBe(true)
    await custom.ctl.interceptor({ next: false }, { data: {} }, { url: '/api/reset' }, {})
    expect(custom.ctl.pending()).toBe(true)
    await custom.ctl.interceptor({ next: true }, { data: {} }, { url: '/api/reset' }, {})
    expect(custom.ctl.pending()).toBe(false)

    // strict：非待改密访问改密页被跳回 home
    custom.setInner('/reset')
    expect(custom.ctl.guard()).toBe(false)
  })
})

describe('inferProFormEndpointsForRoute', () => {
  it('从指定改密路由页推导表单提交接口，不误取登录接口或其它页接口', () => {
    const pages = [
      { label: '改密', url: '/first-password', schema: { type: 'page', body: [
        { type: 'form', api: { method: 'post', url: '/api/password?from=first' }, body: [{ type: 'input-password', name: 'newPassword' }] },
      ] } },
      { label: '登录', url: '/login', schema: { layout: 'login', mode: 'password', api: '/api/login' } },
    ]
    expect(inferProFormEndpointsForRoute(pages, '/first-password')).toEqual(['/api/password'])
  })
})
