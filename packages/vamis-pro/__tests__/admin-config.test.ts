import { describe, expect, it } from 'vitest'
import { createAdminApp, type AdminAppConfig } from '../src'

const page = { label: '首页', url: '/home', schema: { body: '开始' } } as const
const base = { brandName: '工作台', pages: [page] } as const

describe('企业应用配置入口', () => {
  it('编译嵌套页面、独立登录与隐藏 404，不改写原生表单 mode', () => {
    const raw = { type: 'form', mode: 'horizontal', body: [{ type: 'input-text', name: 'name' }] }
    const config = {
      ...base, layout: 'mix', appearance: { theme: 'green', dark: true },
      pages: [
        { label: '登录', url: '/login', schema: { mode: 'password', operation: 'auth.login' } },
        { label: '内容', children: [page, { label: '编辑', url: '/item/:id', schema: raw }] },
        { label: '远程', url: '/remote', schemaApi: '/api/page' },
      ],
    } as const
    const result = createAdminApp(config)
    expect(result).toMatchObject({ type: 'app', viewport: true, layout: 'mix', collapsibleSidebar: true, showBreadcrumb: true })
    expect(result.pages[0]).toMatchObject({ visible: false, bare: true, schema: { type: 'container' } })
    expect(result.pages[1].children[0].schema).toMatchObject({ type: 'page', body: '开始' })
    expect(result.pages[1].children[1].schema).toEqual(raw)
    expect(result.pages[1].children[1].schema.body).not.toBe(raw.body)
    expect(result.pages[2].schemaApi).toBe('/api/page')
    expect(result.pages[3]).toMatchObject({ isDefaultPage: true, visible: false })
    expect(JSON.parse(JSON.stringify(result))).toEqual(createAdminApp(config))
  })

  it('默认侧栏，embed 直接返回单页，旧签名不启用整屏', () => {
    expect(createAdminApp(base).layout).toBe('side')
    expect(createAdminApp({ ...base, mode: 'embed' })).toEqual({ type: 'page', body: '开始' })
    const old = [{ ...page, schema: { type: 'page' } }]
    expect(createAdminApp('旧版', old)).toEqual({ type: 'app', brandName: '旧版', pages: old })
  })

  it.each([
    [{ layout: 'other' }, 'layout'],
    [{ appearance: { brandColor: 'red;' } }, 'appearance.brandColor'],
    [{ sidebarWidth: -1 }, 'sidebarWidth'],
    [{ pages: [{ ...page, schema: { mode: 'other' } }] }, 'pages[0].schema.mode'],
    [{ pages: [{ ...page, schemaApi: '/api/page' }] }, 'pages[0].schema'],
    [{ pages: [{ ...page, url: '//outside' }] }, 'pages[0].url'],
    [{ pages: [{ ...page, url: '/x/:id' }, { label: '组', children: [{ ...page, url: '/x/:key' }] }] }, 'pages[1].children[0].url'],
    [{ mode: 'embed', pages: [page, { ...page, url: '/a' }] }, 'pages'],
    [{ pages: [{ ...page, schema: { type: 'button', onClick() {} } }] }, 'pages'],
  ])('无效配置 %j 指向输入路径', (patch, path) => {
    expect(() => createAdminApp({ ...base, ...patch } as AdminAppConfig)).toThrow(path)
  })
})
