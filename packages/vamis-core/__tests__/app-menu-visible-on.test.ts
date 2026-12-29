import { describe, expect, it } from 'vitest'
import { appMatchRoute, appNav, appRoutes } from '../src/utils/app'

describe('app menu visibleOn / hiddenOn', () => {
  const schema = {
    pages: [
      { label: '公开页', url: '/public', schema: { type: 'page', body: 'P' } },
      {
        label: '仅管理员 ${name}',
        url: '/admin',
        visibleOn: 'role === "admin"',
        schema: { type: 'page', body: 'A' },
      },
      {
        label: '隐藏表达式',
        url: '/cond-hidden',
        hiddenOn: 'hideExtra === true',
        schema: { type: 'page', body: 'H' },
      },
      {
        label: '显式关闭优先',
        url: '/off',
        visible: false,
        visibleOn: '1 == 1',
        schema: { type: 'page', body: 'O' },
      },
      {
        label: '外层组',
        url: '/group',
        children: [
          {
            label: '内层子菜单',
            url: '/group/child',
            visibleOn: 'showChild',
            schema: { type: 'page', body: 'C' },
          },
        ],
      },
      { label: '参数详情', url: '/detail/:id', visibleOn: '1 == 1', schema: { type: 'tpl', tpl: '${id}' } },
    ],
  }

  it('toggles menu items by visibleOn / hiddenOn and respects visible:false priority', () => {
    const memberNav = appNav(schema, { role: 'guest', hideExtra: true, showChild: false, name: 'Ada' })
    expect(memberNav.map((item) => item.label)).toEqual(['公开页', '外层组'])
    expect(memberNav[1].children).toEqual([])

    const adminNav = appNav(schema, { role: 'admin', hideExtra: false, showChild: true, name: '小明' })
    expect(adminNav.map((item) => item.label)).toEqual(['公开页', '仅管理员 小明', '隐藏表达式', '外层组'])
    expect(adminNav[3].children.map((item) => item.label)).toEqual(['内层子菜单'])
  })

  it('keeps hidden menu items matchable in appRoutes and keeps param routes out of menu', () => {
    const routes = appRoutes(schema, { role: 'guest', hideExtra: true, showChild: false })
    const flatPaths: string[] = []
    const walk = (list: typeof routes) => {
      for (const item of list) {
        if (item.path) flatPaths.push(item.path)
        walk(item.children)
      }
    }
    walk(routes)
    expect(flatPaths).toContain('/admin')
    expect(flatPaths).toContain('/off')
    expect(flatPaths).toContain('/group/child')

    const hiddenRoute = appMatchRoute(routes, '/admin')
    expect(hiddenRoute?.route.path).toBe('/admin')
    expect(hiddenRoute?.route.visible).toBe(false)

    const memberNav = appNav(schema, { role: 'guest', hideExtra: true, showChild: false })
    const navPaths: string[] = []
    const walkNav = (list: typeof memberNav) => {
      for (const item of list) {
        if (item.path) navPaths.push(item.path)
        walkNav(item.children)
      }
    }
    walkNav(memberNav)
    expect(navPaths).not.toContain('/admin')
    expect(navPaths).not.toContain('/detail/:id')
  })
})
