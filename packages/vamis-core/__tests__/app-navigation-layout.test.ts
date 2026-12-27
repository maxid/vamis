import { describe, expect, it } from 'vitest'
import { appDefaultPage, appLayoutNav, appMatchRoute, appNav, appNotFoundPage, appRoutes } from '../src/utils/app'

const pages = [
  { label: '登录', url: '/login', bare: true, visible: false, schema: { type: 'page' } },
  { label: '业务', children: [
    { label: '工作台', url: '/dashboard', schema: { type: 'page' } },
    { label: '订单', url: '/orders', schema: { type: 'page' } },
  ] },
  { label: '系统', url: '/system', children: [
    { label: '设置', url: 'settings', schema: { type: 'page' } },
    { label: '成员', url: 'members', schema: { type: 'page' } },
    { label: '详情', url: 'members/:id', schema: { type: 'page' } },
  ] },
  { label: '关于', url: '/about', schema: { type: 'page' } },
]

describe('App 导航与首页', () => {
  it('首页跳过隐藏登录页及隐藏分组，但保留显式深链和独立的 404', () => {
    const routes = appRoutes({
      pages: [
        { url: '/login', bare: true, visible: false, schema: { type: 'page' } },
        { visible: false, children: [{ url: '/private', schemaApi: '/private.json' }] },
        { url: '/404', visible: false, isDefaultPage: true, schema: { type: 'page' } },
        { children: [{ url: '/dashboard', schema: { type: 'page' } }] },
      ],
    })
    expect(appDefaultPage(routes)?.path).toBe('/dashboard')
    expect(appDefaultPage(routes.slice(0, 3))).toBeUndefined()
    expect(appMatchRoute(routes, '/login')?.route.bare).toBe(true)
    expect(appNotFoundPage(routes)?.path).toBe('/404')
  })

  it('side / top / mix 只投影菜单，不改路由；路径前缀分组不生成空白页入口', () => {
    const schema = { pages }
    const nav = appNav(schema)
    const routes = appRoutes(schema)
    const side = appLayoutNav('side', nav, routes, '/dashboard')
    expect(side.top).toEqual([])
    expect(side.aside.filter((row) => !row.group).map((row) => row.item.path)).toEqual([
      '/dashboard', '/orders', '/system/settings', '/system/members', '/about',
    ])
    const top = appLayoutNav('top', nav, routes, '/system/settings')
    expect(top.aside).toEqual([])
    expect(top.top.map((row) => row.item.path)).toEqual([
      '/dashboard', '/orders', '/system/settings', '/system/members', '/about',
    ])
    expect(top.top.find((row) => row.active)?.item.path).toBe('/system/settings')
    const mix = appLayoutNav('mix', nav, routes, '/system/members/42')
    expect(mix.top.map((row) => row.item.label)).toEqual(['业务', '系统', '关于'])
    expect(mix.top.find((row) => row.active)?.item.label).toBe('系统')
    expect(mix.aside.map((row) => row.item.label)).toEqual(['设置', '成员'])
    expect(appLayoutNav('mix', nav, routes, '/about').aside).toEqual([])
    expect(appLayoutNav(undefined, nav, routes, '/dashboard').aside.map((row) => row.item.label)).toEqual([
      '业务', '工作台', '订单', '系统', '设置', '成员', '关于',
    ])
  })
})
