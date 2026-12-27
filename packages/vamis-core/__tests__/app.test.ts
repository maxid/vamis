import { describe, expect, it } from 'vitest'
import {
  appBrandName,
  appBreadcrumb,
  appDefaultPage,
  appMatchPath,
  appMatchRoute,
  appNav,
  appNavKind,
  appRouteByPath,
  appRoutes,
  appNotFoundPage,
  appSlot,
} from '../src/utils/app'

const pages = [
  {
    label: '分组1',
    children: [
      {
        label: '父页面',
        url: '/parent',
        children: [
          {
            label: '子页面',
            url: 'pageA',
            schema: { type: 'page', body: 'Page A' },
          },
        ],
      },
      {
        label: '隐藏页',
        visible: false,
        schema: { type: 'page', body: 'hidden' },
      },
      {
        label: '外链',
        link: 'https://example.com',
      },
      {
        label: '404',
        isDefaultPage: true,
        schema: { type: 'page', body: 'not found' },
      },
    ],
  },
]

describe('appNavKind', () => {
  it('keeps unlabeled-icon children as groups and icon parents as expandable submenus', () => {
    const nav = appNav({
      pages: [
        { label: '业务', children: [
          { label: '订单中心', icon: 'fa fa-list', children: [
            { label: '订单查询', url: '/orders', schema: { type: 'page', body: 'ORDERS' } },
          ] },
          { label: '报表', url: '/reports', schema: { type: 'page', body: 'REPORTS' } },
        ] },
        { label: '系统', url: '/system', children: [
          { label: '设置', url: 'settings', schema: { type: 'page', body: 'SETTINGS' } },
        ] },
      ],
    })
    expect(appNavKind(nav[0], true)).toBe('group')
    expect(appNavKind(nav[0].children[0], true)).toBe('submenu')
    expect(appNavKind(nav[0].children[1], true)).toBe('leaf')
    expect(appNavKind(nav[1], true)).toBe('group')
  })
})

describe('appNav', () => {
  it('joins relative urls and drops visible:false from the menu', () => {
    const nav = appNav({ pages })
    expect(nav).toHaveLength(1)
    expect(nav[0].label).toBe('分组1')
    const kids = nav[0].children
    expect(kids.map((item) => item.label)).toEqual(['父页面', '外链', '404'])
    expect(kids[0].children[0].key).toBe('/parent/pageA')
    expect(kids[0].children[0].schema).toEqual({ type: 'page', body: 'Page A' })
    expect(kids[1].link).toBe('https://example.com')
  })

  it('interpolates brand and labels', () => {
    expect(appBrandName({ brandName: '${name} 应用' }, { name: 'Vamis' })).toBe('Vamis 应用')
    const nav = appNav({ pages: [{ label: '欢迎 ${name}', schema: { type: 'page', body: 'hi' } }] }, { name: 'Ada' })
    expect(nav[0].label).toBe('欢迎 Ada')
  })
})

describe('appDefaultPage / appNotFoundPage', () => {
  it('uses the first schema leaf as home and isDefaultPage as 404', () => {
    const nav = appNav({ pages })
    expect(appDefaultPage(nav)?.label).toBe('子页面')
    expect(appNotFoundPage(nav)?.label).toBe('404')
  })
})

describe('appSlot', () => {
  it('reads header / asideBefore / asideAfter / footer', () => {
    expect(appSlot({ header: { type: 'tpl', tpl: '顶' } }, 'header')).toEqual([{ type: 'tpl', tpl: '顶' }])
    expect(appSlot({ footer: '页脚' }, 'footer')).toEqual(['页脚'])
    expect(appSlot({}, 'asideBefore')).toEqual([])
    expect(appSlot({ asideHeader: { type: 'tpl', tpl: '品牌' } }, 'asideHeader')).toEqual([{ type: 'tpl', tpl: '品牌' }])
    expect(appSlot({ asideFooter: '用户' }, 'asideFooter')).toEqual(['用户'])
  })
})


describe('App routes / params / rewrite / breadcrumb', () => {
  const routePages = [
    {
      label: '分组',
      children: [
        { label: 'A', url: 'a', schema: { type: 'page', body: 'A' } },
        { label: 'B', url: '/b', schemaApi: '/schema/b' },
        { label: 'Hidden', url: '/hidden', visible: false, schema: { type: 'page', body: 'H' } },
        { label: 'Detail', url: '/user/:id', schema: { type: 'tpl', tpl: '${params.id}' } },
        { label: 'Alias', url: '/alias', rewrite: '/target' },
        { label: 'Target', url: '/target', schema: { type: 'tpl', tpl: 'T' } },
      ],
    },
  ]

  it('keeps hidden/schemaApi pages in appRoutes and builds paths', () => {
    const routes = appRoutes({ pages: routePages })
    expect(routes[0].children.map((r) => r.path)).toEqual([
      '/a',
      '/b',
      '/hidden',
      '/user/:id',
      '/alias',
      '/target',
    ])
    expect(routes[0].children[1].remote).toBe(true)
    expect(routes[0].children[2].visible).toBe(false)
    // 导航去掉 hidden/参数路由；schemaApi 页面可选
    const nav = appNav({ pages: routePages })
    expect(nav[0].children.map((r) => r.label)).toEqual(['A', 'B', 'Alias', 'Target'])
    expect(appNotFoundPage(nav)).toBeUndefined()
    expect(appDefaultPage(nav)?.path).toBe('/a')
  })

  it('matches :param paths and returns decoded params', () => {
    expect(appMatchPath('/user/:id', '/user/42')).toEqual({ id: '42' })
    expect(appMatchPath('/user/:id', '/user/a%20b')).toEqual({ id: 'a b' })
    expect(appMatchPath('/user/:id', '/user/42/edit')).toBeNull()
    expect(appMatchPath('/target/', '/target')).toEqual({})
    const routes = appRoutes({ pages: routePages })
    const m = appMatchRoute(routes, '/user/42')
    expect(m?.route.label).toBe('Detail')
    expect(m?.params).toEqual({ id: '42' })
  })

  it('finds rewrite targets and builds breadcrumb trail', () => {
    const routes = appRoutes({ pages: routePages })
    expect(appRouteByPath(routes, '/target')?.label).toBe('Target')
    const bcn = appBreadcrumb(routes, '/a')
    expect(bcn.map((i) => i.label)).toEqual(['首页', 'A'])
    expect(bcn[0].path).toBe('/')
    expect(bcn[1].path).toBe('')
    const full = appBreadcrumb(routes, '/target', { showFullBreadcrumbPath: true, showBreadcrumbHomePath: false })
    expect(full.map((i) => i.label)).toEqual(['分组', 'Target'])
    expect(full[0].path).toBe('')
    expect(full[1].path).toBe('/target')
  })
})
