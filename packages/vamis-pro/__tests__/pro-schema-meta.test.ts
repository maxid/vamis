import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compileProLoginNode, compileProPageNode, compileProResourceNode } from '../src/renderers/compile'
import { PRO_SCHEMA_TYPES } from '../src/renderers/routes'
import { PRO_RENDERER_META } from '../src/renderers/schema-meta'

function readSrc(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), 'utf8')
}

function extractInterfaceKeys(source: string, interfaceName: string): Set<string> {
  const re = new RegExp('export interface ' + interfaceName + '\\b[^{]*\\{')
  const m = re.exec(source)
  expect(m, `interface ${interfaceName}`).toBeTruthy()
  const open = m!.index + m![0].length
  const close = source.indexOf('\n}', open)
  const body = source.slice(open, close)
  const keys = new Set<string>()
  for (const item of body.matchAll(/^\s{2}([a-zA-Z_]\w*)\??:/gm)) keys.add(item[1])
  return keys
}

function extractTypeLiteralKeys(source: string, typeStartText: string, endMarker: string): Set<string> {
  const start = source.indexOf(typeStartText)
  expect(start, typeStartText).toBeGreaterThanOrEqual(0)
  const end = source.indexOf(endMarker, start)
  const body = source.slice(start, end)
  const keys = new Set<string>()
  // 提取行首属性签名与单行内联交叉类型里的顶层 key（api/operation/sendCode/links/mode/slider）
  for (const m of body.matchAll(/^\s{2}([a-zA-Z_]\w*)\??:|[{;&]\s*([a-zA-Z_]\w*)\??:/gm)) {
    keys.add(m[1] || m[2])
  }
  return keys
}

describe('Pro Schema Type 能力自述元数据（组件契约单一来源口径）', () => {
  it('schema-meta.ts 为纯数据模块：除 import type 外零运行时导入、零副作用', () => {
    const src = readSrc('../src/renderers/schema-meta.ts')
    const nonTypeImports = src
      .split('\n')
      .filter((line) => /^\s*import\s+/.test(line) && !/^\s*import\s+type\b/.test(line))
    expect(nonTypeImports).toEqual([])
  })

  it('PRO_RENDERER_META 精确覆盖四个内置 type，属性 key 唯一且均带非空 description', () => {
    expect(Object.keys(PRO_RENDERER_META).sort()).toEqual([...PRO_SCHEMA_TYPES].sort())
    for (const [type, meta] of Object.entries(PRO_RENDERER_META)) {
      expect(meta.name.trim(), `${type} name`).toBeTruthy()
      expect(meta.description.trim(), `${type} description`).toBeTruthy()
      const keys = Object.keys(meta.schema.properties || {})
      expect(new Set(keys).size).toBe(keys.length)
      for (const [key, value] of Object.entries(meta.schema.properties || {})) {
        expect(key, `${type} property key`).not.toBe('type')
        const desc = typeof value === 'string' ? value : value.description
        expect(desc && desc.trim(), `${type}.${key} description`).toBeTruthy()
      }
    }
  })

  it('pro-admin 声明的每个字段都是 AdminConfig 壳字段或 pro-admin.ts 真实读取的运行时字段（无假字段）', () => {
    const adminSrc = readSrc('../src/layouts/admin.ts')
    const shellKeys = new Set([
      ...extractInterfaceKeys(adminSrc, 'AdminStyleConfig'),
      ...extractInterfaceKeys(adminSrc, 'AdminAppConfig'),
      ...extractInterfaceKeys(adminSrc, 'AdminAppearance'),
    ])
    const runtimeReads = new Set(
      [...readSrc('../src/renderers/pro-admin.ts').matchAll(/props\.schema\.([a-zA-Z_]\w*)/g)].map((m) => m[1]),
    )
    for (const key of Object.keys(PRO_RENDERER_META['pro-admin'].schema.properties || {})) {
      expect(shellKeys.has(key) || runtimeReads.has(key), `pro-admin 声明了未消费字段 ${key}`).toBe(true)
    }
  })

  it('pro-login 声明的每个字段都被 compileLoginPage 或 pro-login.ts 真实消费，mode 样本实调通过', () => {
    const loginSrc = readSrc('../src/layouts/login.ts')
    const authSrc = readSrc('../src/presets/auth-login.ts')
    const configKeys = new Set([
      ...extractInterfaceKeys(authSrc, 'LoginShellOptions'),
      ...extractTypeLiteralKeys(loginSrc, 'type LoginShell =', 'type CredentialOptions'),
      ...extractTypeLiteralKeys(loginSrc, 'type CredentialOptions =', 'type LoginRequest'),
      ...extractTypeLiteralKeys(loginSrc, 'type LoginRequest =', 'type PresetSlotGuard'),
      ...extractTypeLiteralKeys(loginSrc, 'export type PresetLoginPanelConfig =', 'export type LoginPageConfig'),
      'mode', 'links', 'api', 'operation', 'body',
      'labels', 'fields', 'remember', 'forgot', 'agreement', 'fieldMapping', 'formFieldNames',
    ])
    const runtimeReads = new Set(
      [...readSrc('../src/renderers/pro-login.ts').matchAll(/props\.schema\.([a-zA-Z_]\w*)/g)].map((m) => m[1]),
    )
    for (const key of Object.keys(PRO_RENDERER_META['pro-login'].schema.properties || {})) {
      expect(configKeys.has(key) || runtimeReads.has(key), `pro-login 声明了未消费字段 ${key}`).toBe(true)
    }

    expect(() => compileProLoginNode({ type: 'pro-login', mode: 'password', api: '/api/login', labels: { username: '账号', password: '密码', submitPassword: '登录' } })).not.toThrow()
    expect(() => compileProLoginNode({ type: 'pro-login', mode: 'sms', api: '/api/sms-login', sendCode: { api: '/api/send', countDownVar: 'sec' } })).not.toThrow()
    expect(() => compileProLoginNode({ type: 'pro-login', mode: 'sso', links: [{ label: 'SSO', url: '/sso' }] })).not.toThrow()
    expect(() => compileProLoginNode({ type: 'pro-login', mode: 'verify', api: '/api/2fa' })).not.toThrow()
  })

  it('pro-page 声明字段按各布局实调 compilePageLayout（rejectUnknown 会拦截任何未消费字段），且全部字段至少覆盖一次', () => {
    const props = new Set(Object.keys(PRO_RENDERER_META['pro-page'].schema.properties || {}))
    const used = new Set<string>()
    const configs: Array<Record<string, unknown>> = [
      { layout: 'page', title: 'T', description: 'D', data: { a: 1 }, toolbar: { type: 'tpl', tpl: 'bar' }, body: 'hi', className: 'c', pageChrome: 'blocks' },
      {
        layout: 'page', title: 'TP',
        tabs: [{ title: 'TabA', body: { type: 'tpl', tpl: 'a' } }],
        fixedHeader: true, footer: [{ type: 'button', label: 'OK' }],
        cardVariant: 'borderless', cardGutter: 'lg', cardHeaderBordered: true, cardHoverable: true,
      },
      { layout: 'list', title: 'L', query: { type: 'form', body: [] }, body: { type: 'crud', columns: [{ name: 'id' }] }, pagination: { type: 'button' } },
      { layout: 'form', title: 'F', groups: [{ title: 'G1', body: [{ type: 'input-text', name: 'a' }] }], actions: [{ type: 'submit' }] },
      { layout: 'detail', title: 'D', items: [{ label: 'ID', content: '1' }], related: { type: 'tpl', tpl: 'r' }, back: { type: 'button' } },
      { layout: 'dashboard', title: 'B', metrics: [{ body: { type: 'tpl', tpl: 'm' } }], charts: { type: 'tpl', tpl: 'c' } },
      { layout: 'split', title: 'S', left: { type: 'tpl', tpl: 'l' }, right: { type: 'tpl', tpl: 'r' } },
      { layout: 'tree-table', title: 'T', tree: { type: 'tpl', tpl: 't' }, table: { type: 'crud', columns: [{ name: 'id' }] } },
      { layout: 'detail', title: 'DF', fields: [{ name: 'status', label: '状态', dict: 'st' }], dicts: { st: { options: [{ label: '启用', value: 'on' }] } } },
      {
        layout: 'tree-table', title: 'TT', tree: { source: '/api/gb-meta-tree', field: 'deptId' },
        crudSpec: { resource: 'MetaItem', fields: [{ name: 'id', label: 'ID' }], actions: { list: { url: '/api/gb-meta-items' } } },
      },
      { layout: 'wizard', title: 'W', steps: [{ title: 'S1', body: { type: 'tpl', tpl: 's1' } }] },
      { layout: 'settings', title: 'Set', aside: { type: 'nav', items: [] }, body: { type: 'tpl', tpl: 'b' } },
      {
        layout: 'profile',
        profile: {
          url: '/api/p',
          initUrl: '/api/p',
          labels: { title: '资料', submit: '保存' },
          fields: [{ name: 'name', label: '姓名', inputType: 'input-text', required: true }],
        },
        password: { url: '/api/pwd', labels: { title: '改密', submit: '提交' } },
        className: 'prof-cls',
      },
      { layout: 'result', kind: 'success', title: '成功', description: '完成', actions: [{ label: '返回', url: '/home' }] },
      { layout: 'exception', kind: '403', title: '无权限', description: '禁止访问', homeUrl: '/home', homeLabel: '首页', backLabel: '返回', showBack: true },
    ]
    for (const cfg of configs) {
      const out = compileProPageNode({ type: 'pro-page', ...cfg })
      expect(out.type).toBeTruthy()
      for (const key of Object.keys(cfg)) if (props.has(key)) used.add(key)
    }
    // mode: resource 单独验证
    compileProPageNode({
      type: 'pro-page', mode: 'resource', resource: 'Order', title: '订单', list: { columns: ['id'], url: '/api/o' },
    })
    used.add('mode')

    const uncovered = [...props].filter((k) => !used.has(k))
    expect(uncovered).toEqual([])
  })

  it('pro-resource 声明字段全部属于资源编译 checkKeys 白名单或 pattern/binding 入口，两种分支实调通过', () => {
    const resSrc = readSrc('../src/patterns/resource-management.ts')
    const allowed = new Set<string>()
    const checkKeysCall = resSrc.indexOf('checkKeys(config, [')
    expect(checkKeysCall).toBeGreaterThanOrEqual(0)
    const close = resSrc.indexOf('])', checkKeysCall)
    for (const m of resSrc.slice(checkKeysCall, close).matchAll(/'([a-zA-Z]+)'/g)) allowed.add(m[1])
    for (const k of ['pattern', 'version', 'binding', 'className', 'crudSpec']) allowed.add(k)

    const declared = Object.keys(PRO_RENDERER_META['pro-resource'].schema.properties || {})
    expect(declared.filter((k) => !allowed.has(k))).toEqual([])

    compileProResourceNode({ type: 'pro-resource', mode: 'resource', resource: 'Order', title: '订单', list: { columns: ['id'], url: '/api/o' }, fields: { id: 'ID' }, primaryKey: 'id' })
    compileProResourceNode({
      type: 'pro-resource',
      pattern: 'resource-management',
      version: 1,
      resource: 'Order',
      list: { columns: ['id'] },
      binding: {
        resource: 'Order', title: '订单', fields: { id: 'ID' },
        operations: { list: { method: 'get', url: '/api/o' } },
        labels: {},
      },
    })
  })
})
