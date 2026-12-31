import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  PRO_ADMIN_SHELL_CLASS,
  PRO_CRUD_BLOCK_CLASS,
  PRO_PAGE_BLOCK_CLASS,
  PRO_PAGE_FLAT_CLASS,
  PRO_PAGE_CHROME_MODES,
  PRO_TOOLBAR_CLASS,
  applyProAdminPagesChrome,
  applyProAdminShellChrome,
  applyProCrudChrome,
  applyProPageChrome,
  createAdminApp,
  createProBlockCard,
  compilePageLayout,
  compileProNode,
  compileResourceCrud,
  normalizeProPageChrome,
  validateProCrudSpec,
  PRO_CRUD_SPEC_JSON_SCHEMA,
} from '../src'

type Rec = Record<string, unknown>

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value as Rec)) deepFreeze((value as Rec)[key])
    Object.freeze(value)
  }
  return value
}

const baseCrudSpec = {
  resource: 'Asset',
  fields: [{ name: 'code', label: '编码' }],
  actions: { list: { url: '/api/assets' } },
}

describe('Pro 默认页面外壳模板（pageChrome）与积木原语', () => {
  it('常量与取值域稳定，非法 pageChrome 抛 INVALID_RESOURCE_SPEC', () => {
    expect(PRO_PAGE_CHROME_MODES).toEqual(['blocks', 'flat'])
    expect(PRO_ADMIN_SHELL_CLASS).toBe('vamis-pro-admin')
    expect(PRO_PAGE_BLOCK_CLASS).toBe('vamis-pro-page')
    expect(PRO_PAGE_FLAT_CLASS).toBe('vamis-pro-page--flat')
    expect(PRO_CRUD_BLOCK_CLASS).toBe('vamis-pro-crud')
    expect(PRO_TOOLBAR_CLASS).toBe('vamis-pro-toolbar')
    expect(normalizeProPageChrome(undefined)).toBe('blocks')
    expect(normalizeProPageChrome('flat')).toBe('flat')
    expect(normalizeProPageChrome(false)).toBe(false)
    for (const bad of ['inline', true, 1, null, {}]) {
      expect(() => normalizeProPageChrome(bad, 'pageChrome')).toThrow(/INVALID_RESOURCE_SPEC: pageChrome/)
    }
  })

  it('applyProPageChrome / applyProCrudChrome 纯函数不可变、幂等、保留用户类并只整理布局槽 CRUD', () => {
    const page = deepFreeze<SchemaObject>({
      type: 'page',
      title: '订单',
      className: 'biz-orders vamis-pro-page--flat',
      body: [
        { type: 'crud', name: 'topCrud', columns: [{ name: 'id', body: { type: 'crud', name: 'colCrudShouldStay' } }] },
        { type: 'form', body: [{ type: 'crud', name: 'formInnerCrud' }] },
        {
          type: 'grid',
          columns: [{ md: 6, body: [{ type: 'crud', name: 'gridCrud' }] }],
        },
        {
          type: 'tabs',
          tabs: [{ title: 'T1', body: [{ type: 'container', body: [{ type: 'crud', name: 'tabCrud' }] }] }],
        },
      ],
    })
    const snapshot = JSON.parse(JSON.stringify(page))

    const out = applyProPageChrome(page, 'blocks')
    expect(out.className).toBe('biz-orders vamis-pro-page')
    const [topCrud, formNode, grid, tabs] = out.body as SchemaObject[]
    expect(topCrud.className).toBe('vamis-pro-crud')
    expect(((topCrud.columns as SchemaObject[])[0].body as SchemaObject).className).toBeUndefined()
    expect(formNode.className).toBeUndefined()
    expect((((grid.columns as SchemaObject[])[0].body as SchemaObject[])[0]).className).toBe('vamis-pro-crud')
    expect(((tabs.tabs as SchemaObject[])[0].body as SchemaObject[])[0]).toBeTruthy()
    const tabContainerBody = ((tabs.tabs as SchemaObject[])[0].body as SchemaObject[])[0].body as SchemaObject[]
    expect(tabContainerBody[0].className).toBe('vamis-pro-crud')

    expect(applyProPageChrome(out, 'blocks')).toEqual(out)
    const flat = applyProPageChrome(page, 'flat')
    expect(flat.className).toBe('biz-orders vamis-pro-page--flat')
    expect((flat.body as SchemaObject[])[0].className).toBeUndefined()
    const off = applyProPageChrome(applyProPageChrome(page, 'blocks'), false)
    expect(off.className).toBe('biz-orders')
    expect(JSON.parse(JSON.stringify(page))).toEqual(snapshot)
    expect(applyProCrudChrome({ type: 'crud', className: 'x vamis-pro-crud' }, false).className).toBe('x')
    expect(applyProPageChrome({ type: 'crud', className: 'keep' }, 'blocks').className).toBe('keep')
  })

  it('compilePageLayout 默认 blocks，支持 flat / false，特殊布局 profile/result/exception 同样支持 pageChrome', () => {
    const dft = compilePageLayout({ title: 'T', body: [{ type: 'crud', columns: [{ name: 'id' }] }] })
    expect(dft.className).toBe('vamis-pro-page')
    expect((dft.body as SchemaObject[])[0].className).toBe('vamis-pro-crud')

    const flat = compilePageLayout({ title: 'T', pageChrome: 'flat', body: [{ type: 'crud', columns: [{ name: 'id' }] }] })
    expect(flat.className).toBe('vamis-pro-page--flat')
    expect((flat.body as SchemaObject[])[0].className).toBeUndefined()

    const raw = compilePageLayout({ title: 'T', pageChrome: false, body: [] })
    expect('className' in raw).toBe(false)

    const profile = compilePageLayout({
      layout: 'profile',
      pageChrome: 'flat',
      profile: {
        url: '/api/p',
        labels: { title: '资料', submit: '保存' },
        fields: [{ name: 'name', label: '姓名', inputType: 'input-text' }],
      },
      password: { url: '/api/pwd', labels: { title: '改密', submit: '提交' } },
    })
    expect(profile.className).toContain('vamis-profile-page')
    expect(profile.className).toContain('vamis-pro-page--flat')
    expect(profile.className).not.toContain('vamis-pro-page ')

    const exc = compilePageLayout({ layout: 'exception', kind: '403', pageChrome: false })
    expect(exc.className).toBe('vamis-exception-page vamis-exception-page--403')
    expect(() => compilePageLayout({ layout: 'page', pageChrome: 'bad' as never })).toThrow(/INVALID_RESOURCE_SPEC: pageChrome/)
  })

  it('compileResourceCrud / validateProCrudSpec / JSON Schema 同步支持 pageChrome', () => {
    const dft = compileResourceCrud(baseCrudSpec as never)
    expect(dft.className).toBe('vamis-pro-crud')
    const off = compileResourceCrud({ ...baseCrudSpec, pageChrome: false } as never)
    expect('className' in off).toBe(false)

    for (const chrome of ['blocks', 'flat', false] as const) {
      const spec = { ...baseCrudSpec, pageChrome: chrome }
      expect(validateProCrudSpec(spec)).toEqual([])
      const jsonSchema = PRO_CRUD_SPEC_JSON_SCHEMA as Rec
      expect((jsonSchema.properties as Rec).pageChrome).toEqual({ enum: ['blocks', 'flat', false] })
    }
    const bad = validateProCrudSpec({ ...baseCrudSpec, pageChrome: 'page' })
    expect(bad.some((d) => d.path === '/pageChrome' && d.level === 'error')).toBe(true)
    expect(() => compileResourceCrud({ ...baseCrudSpec, pageChrome: 'page' } as never)).toThrow(/INVALID_RESOURCE_SPEC: pageChrome/)
  })

  it('compileProNode 展开 pro-page / pro-resource 支持节点级 pageChrome 且不向产物泄漏配置键', () => {
    const p = compileProNode({ type: 'pro-page', layout: 'page', pageChrome: 'flat', body: [{ type: 'crud', columns: [{ name: 'id' }] }] })
    expect(p.type).toBe('page')
    expect(p.className).toBe('vamis-pro-page--flat')
    expect('pageChrome' in p).toBe(false)

    const r = compileProNode({ type: 'pro-resource', resource: 'Asset', pageChrome: false, crudSpec: baseCrudSpec })
    expect(r.type).toBe('crud')
    expect('className' in r).toBe(false)
    expect('pageChrome' in r).toBe(false)
  })

  it('createAdminApp 与 applyProAdminPagesChrome：壳类、路由继承、跳过 bare/登录页', () => {
    const app = createAdminApp({
      brandName: '后台',
      pageChrome: 'blocks',
      pages: [
        { label: '概览', url: '/home', schema: { type: 'page', body: 'hi', className: 'biz-home' } },
        {
          label: '声明页',
          url: '/p',
          schema: { type: 'pro-page', title: 'P', pageChrome: 'flat' },
        },
        { label: '登录', url: '/login', schema: { type: 'pro-login', mode: 'password' } },
        { label: '首登', url: '/first', bare: true, visible: false, schema: { type: 'page', title: '改密' } },
      ],
    })
    expect(app.className).toContain('vamis-pro-admin')
    const pages = app.pages as SchemaObject[]
    expect((pages[0].schema as SchemaObject).className).toBe('biz-home vamis-pro-page')
    expect((pages[1].schema as SchemaObject).pageChrome).toBe('flat')
    expect('className' in (pages[3].schema as SchemaObject)).toBe(false)

    const offApp = createAdminApp({ brandName: '后台', pageChrome: false, pages: [{ label: '概览', url: '/home', schema: { type: 'page', body: 'hi' } }] })
    expect('className' in offApp).toBe(false)
    expect('className' in (offApp.pages[0].schema as SchemaObject)).toBe(false)

    const mapped = applyProAdminPagesChrome([
      { url: '/a', schema: { type: 'pro-resource', crudSpec: baseCrudSpec } },
    ], 'flat') as SchemaObject[]
    expect((mapped[0].schema as SchemaObject).pageChrome).toBe('flat')
    const shell = applyProAdminShellChrome({ type: 'app' }, false)
    expect('className' in shell).toBe(false)

    const card = createProBlockCard([{ type: 'tpl', tpl: 'x' }], '卡片标题')
    expect(card).toEqual({ type: 'panel', title: '卡片标题', body: [{ type: 'tpl', tpl: 'x' }] })
    expect(createProBlockCard({ type: 'button', label: 'B' })).toEqual({ type: 'panel', body: { type: 'button', label: 'B' } })
  })
})
